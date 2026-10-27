use arcadia_lib::{
    db,
    ipc::dto,
    repositories,
    services::{AgentService, ProjectService, SkillService},
};
#[test]
fn bootstrap_pages_reveal_newest_and_reach_101st_without_unbounded_arrays() {
    let dir = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&dir.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut c).unwrap();
    let mut newest = String::new();
    for i in 0..101 {
        ProjectService::create(&mut c, &format!("Project {i}"), &[], None).unwrap();
        newest = AgentService::create(&mut c, &format!("Agent {i}"), "", None, None)
            .unwrap()
            .id;
    }
    let page = dto::build_bootstrap_page(&mut c, 0, 0).unwrap();
    assert_eq!(page.agents.len(), 100);
    assert_eq!(page.agents[0].agent.id, newest);
    assert_eq!(page.projects[0].project.name, "Project 100");
    assert!(page.has_more_agents && page.has_more_projects);
    let next = dto::build_bootstrap_page(&mut c, 100, 100).unwrap();
    assert_eq!(next.agents.len(), 1);
    assert_eq!(next.projects.len(), 1);
    assert!(!next.has_more_agents && !next.has_more_projects);
    assert_ne!(next.agents[0].agent.id, newest);
    assert_eq!(next.world_agents.len(), 1);
}
#[test]
fn skills_pages_align_catalog_with_bindings() {
    let dir = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&dir.path().join("qa.db")).unwrap();
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    let a = AgentService::create(&mut c, "Atlas", "", None, None).unwrap();
    for i in 0..101 {
        let s = SkillService::create_custom(&mut c, &format!("qa.skill.{i}"), "Skill", "").unwrap();
        SkillService::set_for_agent(&mut c, &a.id, &s.id, true, 0, None).unwrap();
    }
    let first = repositories::skill::list_page(&c, 100, 0).unwrap();
    let last = repositories::skill::list_page(&c, 100, 100).unwrap();
    assert_eq!(first.len(), 100);
    assert_eq!(last.len(), 1);
    assert_eq!(first[0].key, "qa.skill.100");
    let links = repositories::skill::list_for_catalog_page(&c, &a.id, 100, 100).unwrap();
    assert_eq!(links.len(), 1);
    assert_eq!(links[0].skill_id, last[0].id);
}
