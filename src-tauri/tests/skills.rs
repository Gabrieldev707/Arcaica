use arcadia_lib::{db, services};

use services::{AgentService, SkillService};

#[test]
fn custom_skill_is_persistent_and_binding_is_idempotent() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    assert!(SkillService::list(&conn).unwrap().is_empty());
    let agent = AgentService::create(&mut conn, "Scout", "Researcher", None, None).unwrap();
    let skill = SkillService::create_custom(
        &mut conn,
        "summarize.local",
        "Summarize",
        "Local description",
    )
    .unwrap();
    assert!(SkillService::create_custom(&mut conn, "summarize.local", "Duplicate", "").is_err());
    SkillService::set_for_agent(
        &mut conn,
        &agent.id,
        &skill.id,
        true,
        2,
        Some("{\"mode\":\"brief\"}"),
    )
    .unwrap();
    SkillService::set_for_agent(&mut conn, &agent.id, &skill.id, false, 3, None).unwrap();
    let state:(i64,i64,i64)=conn.query_row("SELECT enabled,priority,(SELECT count(*) FROM agent_skills) FROM agent_skills WHERE agent_id=?1 AND skill_id=?2",rusqlite::params![agent.id,skill.id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap();
    assert_eq!(state, (0, 3, 1));
    assert!(SkillService::set_for_agent(&mut conn, &agent.id, "missing", true, 0, None).is_err());
    assert!(SkillService::set_for_agent(
        &mut conn,
        &agent.id,
        &skill.id,
        true,
        0,
        Some("not json")
    )
    .is_err());
}
