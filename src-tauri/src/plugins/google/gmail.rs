use super::models::{GmailFetchError, GmailLabelResponse};

pub(super) const GMAIL_INBOX_LABEL_URL: &str =
    "https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX";

fn classify_gmail_http_error(status_code: u16, body: &str) -> GmailFetchError {
    let low = body.to_lowercase();
    if status_code == 403
        && (low.contains("insufficient")
            || low.contains("scope")
            || low.contains("access_token_scope_insufficient"))
    {
        return GmailFetchError::ScopeMissing(
            "Permesso Gmail non concesso: premi Ricollega nell'account Google e abilita la lettura Gmail."
                .to_string(),
        );
    }
    if status_code == 403
        && (low.contains("gmail api has not been used")
            || low.contains("disabled")
            || low.contains("accessnotconfigured"))
    {
        return GmailFetchError::Other(
            "Gmail API non abilitata nel progetto Google Cloud.".to_string(),
        );
    }
    GmailFetchError::Other(format!("Errore Gmail ({status_code})"))
}

fn extract_gmail_unread_count(label: &GmailLabelResponse) -> u32 {
    label.messages_unread.or(label.threads_unread).unwrap_or(0)
}

pub(super) async fn fetch_gmail_unread_count(
    client: &reqwest::Client,
    access_token: &str,
) -> Result<u32, GmailFetchError> {
    let resp = client
        .get(GMAIL_INBOX_LABEL_URL)
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| GmailFetchError::Other(e.to_string()))?;

    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(classify_gmail_http_error(status.as_u16(), &body));
    }

    let label: GmailLabelResponse = resp
        .json()
        .await
        .map_err(|e| GmailFetchError::Other(e.to_string()))?;
    Ok(extract_gmail_unread_count(&label))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_gmail_http_errors_accurately() {
        assert!(matches!(
            classify_gmail_http_error(403, "Request had insufficient authentication scopes"),
            GmailFetchError::ScopeMissing(_)
        ));
        assert!(matches!(
            classify_gmail_http_error(403, "ACCESS_TOKEN_SCOPE_INSUFFICIENT"),
            GmailFetchError::ScopeMissing(_)
        ));

        match classify_gmail_http_error(403, "Gmail API has not been used in project 123") {
            GmailFetchError::Other(msg) => assert!(msg.contains("non abilitata")),
            GmailFetchError::ScopeMissing(_) => panic!("atteso Other per API disabilitata"),
        }

        match classify_gmail_http_error(500, "internal error") {
            GmailFetchError::Other(msg) => assert!(msg.contains("500")),
            GmailFetchError::ScopeMissing(_) => panic!("atteso Other per HTTP 500"),
        }
    }

    #[test]
    fn extracts_unread_count_with_threads_fallback() {
        let both = GmailLabelResponse {
            messages_unread: Some(7),
            threads_unread: Some(3),
        };
        assert_eq!(extract_gmail_unread_count(&both), 7);

        let threads_only = GmailLabelResponse {
            messages_unread: None,
            threads_unread: Some(4),
        };
        assert_eq!(extract_gmail_unread_count(&threads_only), 4);

        let empty = GmailLabelResponse {
            messages_unread: None,
            threads_unread: None,
        };
        assert_eq!(extract_gmail_unread_count(&empty), 0);
    }
}
