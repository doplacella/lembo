use std::sync::OnceLock;
use std::time::Duration;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(12);
const POOL_IDLE_TIMEOUT: Duration = Duration::from_secs(90);
const USER_AGENT: &str = "Lembo/0.77.4 (Windows; Microsoft Store)";

static SHARED_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

pub fn shared_http_client() -> &'static reqwest::Client {
    SHARED_CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .pool_idle_timeout(POOL_IDLE_TIMEOUT)
            .user_agent(USER_AGENT)
            .build()
            .unwrap_or_else(|_| reqwest::Client::new())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn returns_same_singleton_client_instance() {
        let first = shared_http_client() as *const reqwest::Client;
        let second = shared_http_client() as *const reqwest::Client;
        assert_eq!(first, second);
    }

    #[test]
    fn defines_expected_timeout_and_user_agent_constants() {
        assert_eq!(REQUEST_TIMEOUT, Duration::from_secs(12));
        assert_eq!(POOL_IDLE_TIMEOUT, Duration::from_secs(90));
        assert!(USER_AGENT.starts_with("Lembo/"));
        assert!(USER_AGENT.contains("(Windows; Microsoft Store)"));
    }
}
