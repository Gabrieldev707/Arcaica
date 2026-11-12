//! Explicit TLS crypto provider, shared by all HTTP client construction paths.
pub fn init_tls(){
    static INIT:std::sync::Once=std::sync::Once::new();
    INIT.call_once(||{let _=rustls::crypto::ring::default_provider().install_default();});
}
