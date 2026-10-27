use arcadia_lib::domain::knowledge_graph::GraphRequest;

#[test]
fn rejects_unbounded_and_untrusted_graph_requests() {
    for input in [
        r#"{"depth":0,"nodeLimit":200}"#,
        r#"{"depth":3,"nodeLimit":200}"#,
        r#"{"depth":1,"nodeLimit":0}"#,
        r#"{"depth":2,"nodeLimit":501}"#,
        r#"{"depth":1,"nodeLimit":20,"projectId":"../private"}"#,
        r#"{"depth":1,"nodeLimit":20,"focusId":"document:../private"}"#,
        r#"{"depth":1,"nodeLimit":20,"cursor":"fake"}"#,
        r#"{"depth":1,"nodeLimit":20,"subjectId":"other"}"#,
    ] {
        let result = serde_json::from_str::<GraphRequest>(input);
        assert!(result.is_err() || result.unwrap().validate().is_err(), "{input}");
    }
    let large = serde_json::json!({"depth":1,"nodeLimit":20,"cursor":"a".repeat(2049)});
    assert!(serde_json::from_value::<GraphRequest>(large).unwrap().validate().is_err());
}

#[test]
fn admits_bounded_overview_and_namespaced_focus() {
    for focus in [None, Some("personal:local"), Some("source:11111111-1111-4111-8111-111111111111")] {
        let request: GraphRequest = serde_json::from_value(serde_json::json!({"depth":2,"nodeLimit":200,"focusId":focus})).unwrap();
        request.validate().unwrap();
    }
}

#[test]
fn source_focus_requires_room_for_context_and_focus_anchors() {
 let request:GraphRequest=serde_json::from_value(serde_json::json!({"depth":2,"nodeLimit":1,"focusId":"source:11111111-1111-4111-8111-111111111111"})).unwrap();
 assert!(request.validate().is_err());
}
