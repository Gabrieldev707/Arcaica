use arcadia_lib::{db,domain::personal::{TaskInput,CalendarInput},services::personal::PersonalService};

#[test]
fn calendar_pins_are_paged_by_scheduled_date_and_do_not_depend_on_global_first_page() {
 let dir=tempfile::tempdir().unwrap();let mut conn=db::open_connection(&dir.path().join("calendar.db")).unwrap();db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
 let (task,_)=PersonalService::save_task(&mut conn,TaskInput{id:None,title:"Calendar pin".into(),description:"".into(),status:"TODO".into(),priority:"HIGH".into(),project_id:None,agent_id:None,due_at:Some("2099-05-20T10:00:00Z".into()),scheduled_at:Some("2099-05-14T10:00:00Z".into()),expected_updated_at:None,utc_offset_minutes:Some(180)}).unwrap();
 let pins=PersonalService::list_calendar_tasks(&conn,"2099-05-14T00:00:00Z","2099-05-15T00:00:00Z",100,0).unwrap();assert_eq!(pins[0].id,task.id);
 assert!(PersonalService::list_calendar_tasks(&conn,"2099-05-20T00:00:00Z","2099-05-21T00:00:00Z",100,0).unwrap().is_empty());
 assert!(PersonalService::list_calendar_tasks(&conn,"bad","2099-05-21T00:00:00Z",100,0).is_err());
 assert!(PersonalService::list_calendar_tasks(&conn,"2099-05-14T00:00:00Z","2099-05-15T00:00:00Z",101,0).is_err());
}

#[test]
fn event_reminder_is_persistent_deduplicated_and_cancellation_hides_it() {
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("reminders.db");let mut conn=db::open_connection(&path).unwrap();db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
 let starts=chrono::Utc::now()+chrono::Duration::minutes(10);let ends=starts+chrono::Duration::hours(1);
 let (event,_)=PersonalService::save_calendar(&mut conn,CalendarInput{id:None,title:"Upcoming planning".into(),description:"".into(),starts_at:starts.to_rfc3339(),ends_at:Some(ends.to_rfc3339()),all_day:false,project_id:None,agent_id:None,expected_updated_at:None,utc_offset_minutes:Some(180)}).unwrap();
 assert_eq!(PersonalService::sync_due_notifications(&mut conn,180).unwrap(),1);
 assert_eq!(PersonalService::sync_due_notifications(&mut conn,180).unwrap(),0);
 let notices=PersonalService::list_notifications(&conn,100,0).unwrap();assert_eq!(notices[0].target_kind,"CALENDAR");assert_eq!(notices[0].target_id,event.id);assert!(notices[0].body.contains("15"));
 drop(conn);let mut conn=db::open_connection(&path).unwrap();assert_eq!(PersonalService::list_notifications(&conn,100,0).unwrap().len(),1);
 PersonalService::archive(&mut conn,"CALENDAR",&event.id,&event.updated_at).unwrap();
 PersonalService::sync_due_notifications(&mut conn,180).unwrap();
 assert!(PersonalService::list_notifications(&conn,100,0).unwrap().is_empty());
}
