use super::auth::{
    check_token_matches_credentials, clear_session_files_and_state, ensure_valid_token,
    token_grants_tasks_scope,
};
use super::calendar::encode_path_segment;
use super::models::{
    CreateGoogleTaskInput, GooglePathsRef, GoogleTaskItem, GoogleTaskListItem, RawTask,
    TaskListsResponse, TasksFetchError, TasksFetchResult, TasksResponse, UpdateGoogleTaskInput,
};
use super::{read_tokens_snapshot, GoogleState};
use chrono::NaiveDate;
use tauri::{AppHandle, Emitter, State};

pub(super) const TASKS_LISTS_URL: &str = "https://tasks.googleapis.com/tasks/v1/users/@me/lists";
pub(super) const TASKS_BASE_URL: &str = "https://tasks.googleapis.com/tasks/v1/lists";
const MAX_TASK_LISTS: usize = 6;

fn classify_tasks_http_error(status_code: u16, body: &str) -> TasksFetchError {
    let low = body.to_lowercase();
    if status_code == 403
        && (low.contains("insufficient")
            || low.contains("scope")
            || low.contains("access_token_scope_insufficient"))
    {
        return TasksFetchError::ScopeMissing(
            "Permesso Google Tasks non concesso: premi Ricollega per abilitare Google Tasks."
                .to_string(),
        );
    }
    if status_code == 403
        && (low.contains("tasks api has not been used")
            || low.contains("disabled")
            || low.contains("accessnotconfigured"))
    {
        return TasksFetchError::Other(
            "Google Tasks API non abilitata nel progetto Google Cloud.".to_string(),
        );
    }
    TasksFetchError::Other(format!("Errore Google Tasks ({status_code})"))
}

fn sanitize_task_list_id(raw: Option<&str>) -> String {
    let clean = raw.map(str::trim).filter(|s| !s.is_empty());
    match clean {
        Some(id) if !id.contains("..") && !id.contains('/') => id.to_string(),
        _ => "@default".to_string(),
    }
}

fn validate_task_id(raw: &str) -> Result<String, String> {
    let clean = raw.trim();
    if clean.is_empty()
        || clean.contains("..")
        || clean.contains('/')
        || clean.contains('?')
        || clean.contains('#')
    {
        return Err("ID attività non valido.".to_string());
    }
    Ok(clean.to_string())
}

fn normalize_due_iso(raw: Option<&str>) -> Option<String> {
    let s = raw?.trim();
    let date_part = s.get(..10)?;
    NaiveDate::parse_from_str(date_part, "%Y-%m-%d")
        .ok()
        .map(|d| d.format("%Y-%m-%d").to_string())
}

fn format_due_rfc3339(raw: &str) -> Result<String, String> {
    let clean = raw.trim();
    let date = NaiveDate::parse_from_str(clean, "%Y-%m-%d")
        .map_err(|_| "Data scadenza non valida (atteso AAAA-MM-GG).".to_string())?;
    Ok(format!("{}T00:00:00.000Z", date.format("%Y-%m-%d")))
}

fn sort_tasks(tasks: &mut [GoogleTaskItem]) {
    tasks.sort_by(|a, b| {
        a.completed
            .cmp(&b.completed)
            .then_with(|| match (&a.due_iso, &b.due_iso) {
                (Some(da), Some(db)) => da.cmp(db),
                (Some(_), None) => std::cmp::Ordering::Less,
                (None, Some(_)) => std::cmp::Ordering::Greater,
                (None, None) => std::cmp::Ordering::Equal,
            })
            .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase()))
    });
}

fn raw_to_task_item(
    raw: RawTask,
    task_list_id: &str,
    task_list_title: &str,
) -> Option<GoogleTaskItem> {
    if raw.deleted.unwrap_or(false) || raw.hidden.unwrap_or(false) {
        return None;
    }
    let title = raw
        .title
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())?;
    let notes = raw
        .notes
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let completed = raw.status.as_deref() == Some("completed");
    Some(GoogleTaskItem {
        id: raw.id,
        task_list_id: task_list_id.to_string(),
        task_list_title: task_list_title.to_string(),
        title,
        notes,
        due_iso: normalize_due_iso(raw.due.as_deref()),
        completed,
        updated: raw.updated,
        web_view_link: raw.web_view_link,
    })
}

pub(super) async fn fetch_google_tasks(
    client: &reqwest::Client,
    access_token: &str,
) -> TasksFetchResult {
    let lists_resp = client
        .get(TASKS_LISTS_URL)
        .bearer_auth(access_token)
        .query(&[("maxResults", "20")])
        .send()
        .await
        .map_err(|e| TasksFetchError::Other(e.to_string()))?;

    let lists_status = lists_resp.status();
    if !lists_status.is_success() {
        let body = lists_resp.text().await.unwrap_or_default();
        return Err(classify_tasks_http_error(lists_status.as_u16(), &body));
    }

    let lists_data: TaskListsResponse = lists_resp
        .json()
        .await
        .map_err(|e| TasksFetchError::Other(e.to_string()))?;

    let task_lists: Vec<GoogleTaskListItem> = lists_data
        .items
        .unwrap_or_default()
        .into_iter()
        .filter(|l| !l.id.trim().is_empty())
        .map(|l| GoogleTaskListItem {
            id: l.id,
            title: l
                .title
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "Tasks".to_string()),
        })
        .take(MAX_TASK_LISTS)
        .collect();

    let mut all_tasks: Vec<GoogleTaskItem> = Vec::new();
    for list in &task_lists {
        let url = format!("{}/{}/tasks", TASKS_BASE_URL, encode_path_segment(&list.id));
        let resp = match client
            .get(&url)
            .bearer_auth(access_token)
            .query(&[
                ("showCompleted", "true"),
                ("showHidden", "false"),
                ("maxResults", "100"),
            ])
            .send()
            .await
        {
            Ok(r) => r,
            Err(_) => continue,
        };
        if !resp.status().is_success() {
            let st = resp.status().as_u16();
            if st == 403 {
                let body = resp.text().await.unwrap_or_default();
                return Err(classify_tasks_http_error(st, &body));
            }
            continue;
        }
        if let Ok(data) = resp.json::<TasksResponse>().await {
            for raw in data.items.unwrap_or_default() {
                if let Some(item) = raw_to_task_item(raw, &list.id, &list.title) {
                    all_tasks.push(item);
                }
            }
        }
    }

    sort_tasks(&mut all_tasks);
    Ok((task_lists, all_tasks))
}

fn check_tasks_session(
    state: &State<'_, GoogleState>,
    app: &AppHandle,
) -> Result<super::models::StoredTokens, String> {
    let tok = read_tokens_snapshot(&state.tokens)
        .ok_or_else(|| "Account Google non collegato.".to_string())?;
    if let Err(reason) = check_token_matches_credentials(&tok, &state.creds_path) {
        let (ws_snap, c_snap) = clear_session_files_and_state(
            &state.tokens,
            &state.payload,
            &state.contacts,
            GooglePathsRef {
                token_path: &state.token_path,
                contacts_path: &state.contacts_path,
                creds_path: &state.creds_path,
            },
            &state.contacts_dirty,
            Some(reason.clone()),
        );
        let _ = app.emit("google:update", &ws_snap);
        let _ = app.emit("google:contacts-update", &c_snap);
        return Err(reason);
    }
    if !token_grants_tasks_scope(tok.granted_scopes.as_deref()) {
        let msg = "Permesso Google Tasks non concesso: premi Ricollega per abilitare Google Tasks."
            .to_string();
        let ws_snap = {
            let mut guard = state.payload.lock().unwrap();
            guard.has_tasks_access = false;
            guard.tasks_error = Some(msg.clone());
            guard.clone()
        };
        let _ = app.emit("google:update", &ws_snap);
        return Err(msg);
    }
    Ok(tok)
}

fn mark_tasks_scope_error_if_403(
    state: &State<'_, GoogleState>,
    app: &AppHandle,
    status_code: u16,
    body: &str,
) -> String {
    match classify_tasks_http_error(status_code, body) {
        TasksFetchError::ScopeMissing(msg) => {
            let ws_snap = {
                let mut guard = state.payload.lock().unwrap();
                guard.has_tasks_access = false;
                guard.tasks_error = Some(msg.clone());
                guard.clone()
            };
            let _ = app.emit("google:update", &ws_snap);
            msg
        }
        TasksFetchError::Other(msg) => msg,
    }
}

pub(super) async fn create_google_task(
    input: CreateGoogleTaskInput,
    app: AppHandle,
    state: State<'_, GoogleState>,
) -> Result<GoogleTaskItem, String> {
    let clean_title = input.title.trim().to_string();
    if clean_title.is_empty() {
        return Err("Inserisci il titolo dell'attività.".to_string());
    }
    let list_id = sanitize_task_list_id(input.task_list_id.as_deref());
    let mut tok = check_tasks_session(&state, &app)?;

    let client = crate::http_client::shared_http_client().clone();
    let access_token = ensure_valid_token(
        &client,
        &mut tok,
        &state.token_path,
        &state.creds_path,
        &state.tokens,
    )
    .await?;

    let mut body = serde_json::json!({ "title": clean_title });
    if let Some(notes) = input
        .notes
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
    {
        body["notes"] = serde_json::Value::String(notes);
    }
    if let Some(due_raw) = input
        .due_iso
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        body["due"] = serde_json::Value::String(format_due_rfc3339(due_raw)?);
    }

    let url = format!("{}/{}/tasks", TASKS_BASE_URL, encode_path_segment(&list_id));
    let resp = client
        .post(&url)
        .bearer_auth(&access_token)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = resp.status();
    if !status.is_success() {
        let err_body = resp.text().await.unwrap_or_default();
        return Err(mark_tasks_scope_error_if_403(
            &state,
            &app,
            status.as_u16(),
            &err_body,
        ));
    }

    let created_raw: RawTask = resp.json().await.map_err(|e| e.to_string())?;
    let list_title = {
        let g = state.payload.lock().unwrap();
        g.task_lists
            .iter()
            .find(|l| l.id == list_id)
            .map(|l| l.title.clone())
            .unwrap_or_else(|| "Tasks".to_string())
    };
    let created_item =
        raw_to_task_item(created_raw, &list_id, &list_title).unwrap_or_else(|| GoogleTaskItem {
            id: String::new(),
            task_list_id: list_id,
            task_list_title: list_title,
            title: clean_title,
            notes: None,
            due_iso: normalize_due_iso(input.due_iso.as_deref()),
            completed: false,
            updated: None,
            web_view_link: None,
        });

    if !created_item.id.is_empty() {
        let ws_snap = {
            let mut guard = state.payload.lock().unwrap();
            guard.has_tasks_access = true;
            guard.tasks_error = None;
            guard.tasks.retain(|t| t.id != created_item.id);
            guard.tasks.push(created_item.clone());
            sort_tasks(&mut guard.tasks);
            guard.clone()
        };
        let _ = app.emit("google:update", &ws_snap);
    }

    state.refresh_notify.notify_one();
    Ok(created_item)
}

pub(super) async fn update_google_task(
    input: UpdateGoogleTaskInput,
    app: AppHandle,
    state: State<'_, GoogleState>,
) -> Result<GoogleTaskItem, String> {
    let clean_task_id = validate_task_id(&input.task_id)?;
    let list_id = sanitize_task_list_id(input.task_list_id.as_deref());
    let mut tok = check_tasks_session(&state, &app)?;

    let client = crate::http_client::shared_http_client().clone();
    let access_token = ensure_valid_token(
        &client,
        &mut tok,
        &state.token_path,
        &state.creds_path,
        &state.tokens,
    )
    .await?;

    let mut body = serde_json::json!({});
    if let Some(title) = input.title.as_deref().map(str::trim) {
        if title.is_empty() {
            return Err("Inserisci il titolo dell'attività.".to_string());
        }
        body["title"] = serde_json::Value::String(title.to_string());
    }
    if let Some(notes) = input.notes {
        let trimmed = notes.trim().to_string();
        body["notes"] = serde_json::Value::String(trimmed);
    }
    if let Some(due_raw) = input.due_iso {
        let trimmed = due_raw.trim();
        if trimmed.is_empty() {
            body["due"] = serde_json::Value::Null;
        } else {
            body["due"] = serde_json::Value::String(format_due_rfc3339(trimmed)?);
        }
    }
    if let Some(done) = input.completed {
        if done {
            body["status"] = serde_json::Value::String("completed".to_string());
        } else {
            body["status"] = serde_json::Value::String("needsAction".to_string());
            body["completed"] = serde_json::Value::Null;
        }
    }

    let url = format!(
        "{}/{}/tasks/{}",
        TASKS_BASE_URL,
        encode_path_segment(&list_id),
        encode_path_segment(&clean_task_id)
    );
    let resp = client
        .patch(&url)
        .bearer_auth(&access_token)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = resp.status();
    if !status.is_success() {
        let err_body = resp.text().await.unwrap_or_default();
        return Err(mark_tasks_scope_error_if_403(
            &state,
            &app,
            status.as_u16(),
            &err_body,
        ));
    }

    let updated_raw: RawTask = resp.json().await.map_err(|e| e.to_string())?;
    let list_title = {
        let g = state.payload.lock().unwrap();
        g.task_lists
            .iter()
            .find(|l| l.id == list_id)
            .map(|l| l.title.clone())
            .unwrap_or_else(|| "Tasks".to_string())
    };
    let updated_item = raw_to_task_item(updated_raw, &list_id, &list_title)
        .ok_or_else(|| "Risposta non valida da Google Tasks.".to_string())?;

    let ws_snap = {
        let mut guard = state.payload.lock().unwrap();
        guard.has_tasks_access = true;
        guard.tasks_error = None;
        guard.tasks.retain(|t| t.id != updated_item.id);
        guard.tasks.push(updated_item.clone());
        sort_tasks(&mut guard.tasks);
        guard.clone()
    };
    let _ = app.emit("google:update", &ws_snap);
    state.refresh_notify.notify_one();
    Ok(updated_item)
}

pub(super) async fn delete_google_task(
    task_list_id: Option<String>,
    task_id: String,
    app: AppHandle,
    state: State<'_, GoogleState>,
) -> Result<(), String> {
    let clean_task_id = validate_task_id(&task_id)?;
    let list_id = sanitize_task_list_id(task_list_id.as_deref());
    let mut tok = check_tasks_session(&state, &app)?;

    let client = crate::http_client::shared_http_client().clone();
    let access_token = ensure_valid_token(
        &client,
        &mut tok,
        &state.token_path,
        &state.creds_path,
        &state.tokens,
    )
    .await?;

    let url = format!(
        "{}/{}/tasks/{}",
        TASKS_BASE_URL,
        encode_path_segment(&list_id),
        encode_path_segment(&clean_task_id)
    );
    let resp = client
        .delete(&url)
        .bearer_auth(&access_token)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = resp.status();
    if !status.is_success() && status.as_u16() != 404 && status.as_u16() != 410 {
        let err_body = resp.text().await.unwrap_or_default();
        return Err(mark_tasks_scope_error_if_403(
            &state,
            &app,
            status.as_u16(),
            &err_body,
        ));
    }

    let ws_snap = {
        let mut guard = state.payload.lock().unwrap();
        guard.tasks.retain(|t| t.id != clean_task_id);
        guard.tasks_error = None;
        guard.clone()
    };
    let _ = app.emit("google:update", &ws_snap);
    state.refresh_notify.notify_one();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_tasks_http_errors_accurately() {
        assert!(matches!(
            classify_tasks_http_error(403, "Request had insufficient authentication scopes"),
            TasksFetchError::ScopeMissing(_)
        ));
        match classify_tasks_http_error(403, "Tasks API has not been used in project 123") {
            TasksFetchError::Other(msg) => assert!(msg.contains("non abilitata")),
            TasksFetchError::ScopeMissing(_) => panic!("atteso Other per API disabilitata"),
        }
        match classify_tasks_http_error(500, "boom") {
            TasksFetchError::Other(msg) => assert!(msg.contains("500")),
            TasksFetchError::ScopeMissing(_) => panic!("atteso Other per HTTP 500"),
        }
    }

    #[test]
    fn validates_task_ids_and_due_dates() {
        assert_eq!(validate_task_id("  t123_abc  ").unwrap(), "t123_abc");
        assert!(validate_task_id("").is_err());
        assert!(validate_task_id("a/b").is_err());
        assert!(validate_task_id("..bad").is_err());

        assert_eq!(
            normalize_due_iso(Some("2026-12-30T00:00:00.000Z")),
            Some("2026-12-30".to_string())
        );
        assert_eq!(normalize_due_iso(Some("invalid")), None);
        assert_eq!(
            format_due_rfc3339("2026-12-30").unwrap(),
            "2026-12-30T00:00:00.000Z"
        );
        assert!(format_due_rfc3339("30/12/2026").is_err());
    }

    #[test]
    fn sorts_tasks_incomplete_then_due_then_title() {
        let mk = |id: &str, title: &str, due: Option<&str>, done: bool| GoogleTaskItem {
            id: id.to_string(),
            task_list_id: "l1".to_string(),
            task_list_title: "My Tasks".to_string(),
            title: title.to_string(),
            notes: None,
            due_iso: due.map(|s| s.to_string()),
            completed: done,
            updated: None,
            web_view_link: None,
        };
        let mut items = vec![
            mk("4", "Zeta done", Some("2026-01-01"), true),
            mk("3", "Beta no due", None, false),
            mk("2", "Alpha later", Some("2026-12-31"), false),
            mk("1", "Gamma soon", Some("2026-12-30"), false),
        ];
        sort_tasks(&mut items);
        let ids: Vec<&str> = items.iter().map(|i| i.id.as_str()).collect();
        assert_eq!(ids, vec!["1", "2", "3", "4"]);
    }
}
