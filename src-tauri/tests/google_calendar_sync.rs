use arcadia_lib::{db,services::{CalendarSyncService,google_calendar::{CalendarChange,CalendarSyncBatch}},secrets::SecretRef};
use uuid::Uuid;

fn upsert(id:&str,title:&str)->CalendarChange {
    CalendarChange::Upsert{external_id:id.into(),etag:Some("e1".into()),title:title.into(),starts_at:"2026-10-13T10:00:00Z".into(),ends_at:"2026-10-13T11:00:00Z".into(),all_day:false}
}

#[test]
fn incremental_sync_preserves_identity_and_rejects_stale_or_partial_batches() {
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let id=Uuid::new_v4();
    conn.execute("INSERT INTO connectors(id,key,name,kind,status,secret_ref,created_at,updated_at) VALUES (?1,'google-calendar','Google Calendar','API','CONNECTED',?2,'t','t')",rusqlite::params![id.to_string(),SecretRef::connection_oauth(id).as_str()]).unwrap();
    CalendarSyncService::apply(&mut conn,id,None,true,CalendarSyncBatch{changes:vec![upsert("a","Alpha"),upsert("b","Beta")],next_sync_token:"s1".into()}).unwrap();
    let alpha_id:String=conn.query_row("SELECT id FROM external_calendar_events WHERE external_id='a'",[],|r|r.get(0)).unwrap();
    CalendarSyncService::apply(&mut conn,id,Some("s1"),false,CalendarSyncBatch{changes:vec![upsert("a","Alpha updated"),CalendarChange::Cancelled{external_id:"b".into()}],next_sync_token:"s2".into()}).unwrap();
    assert_eq!(conn.query_row("SELECT id FROM external_calendar_events WHERE external_id='a'",[],|r|r.get::<_,String>(0)).unwrap(),alpha_id);
    assert_eq!(conn.query_row("SELECT status FROM external_calendar_events WHERE external_id='b'",[],|r|r.get::<_,String>(0)).unwrap(),"CANCELLED");
    assert!(CalendarSyncService::apply(&mut conn,id,Some("s1"),false,CalendarSyncBatch{changes:vec![upsert("a","Stale")],next_sync_token:"s3".into()}).is_err());
    assert!(CalendarSyncService::apply(&mut conn,id,Some("s2"),false,CalendarSyncBatch{changes:vec![upsert("a",&"x".repeat(241))],next_sync_token:"s3".into()}).is_err());
    assert_eq!(conn.query_row("SELECT title FROM external_calendar_events WHERE external_id='a'",[],|r|r.get::<_,String>(0)).unwrap(),"Alpha updated");
    assert_eq!(conn.query_row("SELECT sync_token FROM calendar_sync_cursors WHERE connection_id=?1",[id.to_string()],|r|r.get::<_,String>(0)).unwrap(),"s2");
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap(),0);
}

#[test]
fn synced_event_projects_into_calendar_today_and_search_without_becoming_local_editable() {
    use arcadia_lib::{repositories::personal,services::{personal::PersonalService,SearchService}};
    use chrono::{Datelike,Local,TimeZone,Utc};
    let dir=tempfile::tempdir().unwrap();
    let mut conn=db::open_connection(&dir.path().join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
    let id=Uuid::new_v4();
    conn.execute("INSERT INTO connectors(id,key,name,kind,status,secret_ref,created_at,updated_at) VALUES (?1,'google-calendar','Google Calendar','API','CONNECTED',?2,'t','t')",rusqlite::params![id.to_string(),SecretRef::connection_oauth(id).as_str()]).unwrap();
    let today=Local::now().date_naive();
    let start=Local.with_ymd_and_hms(today.year(),today.month(),today.day(),12,0,0).earliest().unwrap().with_timezone(&Utc);
    let end=start+chrono::Duration::hours(1);
    CalendarSyncService::apply(&mut conn,id,None,true,CalendarSyncBatch{changes:vec![CalendarChange::Upsert{external_id:"remote-qa".into(),etag:None,title:"QA external calendar event".into(),starts_at:start.to_rfc3339(),ends_at:end.to_rfc3339(),all_day:false}],next_sync_token:"s1".into()}).unwrap();
    let offset=Local::now().offset().local_minus_utc()/-60;
    let projection=PersonalService::today(&conn,offset).unwrap();
    assert!(projection.calendar_today.iter().any(|event|event.title=="QA external calendar event"&&event.source=="GOOGLE_CALENDAR"));
    let calendar=personal::list_calendar(&conn,&(start-chrono::Duration::hours(1)).to_rfc3339(),&(end+chrono::Duration::hours(1)).to_rfc3339(),100,0).unwrap();
    let external=calendar.iter().find(|event|event.external_id.as_deref()==Some("remote-qa")).unwrap();
    assert!(personal::get_local_calendar(&conn,&external.id).unwrap().is_none());
    assert!(SearchService::run(&conn,"QA external calendar event",30).unwrap().iter().any(|hit|hit.id==external.id&&hit.kind=="CALENDAR"));
}
