pub mod db;
pub mod infrastructure;
pub mod domain;
pub mod ipc;
pub mod repositories;
pub mod runtime;
pub mod secrets;
pub mod services;

#[cfg(feature = "desktop")]
pub fn run() {
    use ipc::chat::*;
    use ipc::workspace::*;
    use ipc::monitoring::*;
    use ipc::knowledge::*;
    use ipc::github::*;
    use ipc::projects_manifest::*;
    use ipc::project_commands::*;
    use ipc::connections::*;
    use ipc::tools::*;
    use ipc::personal::*;
    use ipc::{commands::*, BackendState};
    use tauri::Manager;
    let context=tauri::generate_context!();
    #[cfg(feature="memory-qa")]
    if context.config().identifier!="local.arcadia.memorywatchqa"{
        eprintln!("QA configuration required; application not started");
        return;
    }
    #[cfg(feature="audit-qa")]
    if context.config().identifier!="local.arcadia.masterloopqa" || !cfg!(debug_assertions) {
        eprintln!("Isolated debug QA configuration required; application not started");return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let state = BackendState::new();
            app.manage(state.clone());
            app.manage(runtime::RuntimeManager::default());
            app.manage(services::ProjectCommandRunner::default());
            app.manage(services::project_health::ProjectHealthService::default());
            app.manage(runtime::ChatGenerationManager::default());
            app.manage(services::google_auth_coordinator::GoogleAuthCoordinator::default());
            app.manage(services::connections::ConnectionRuntime::new(
                secrets::WindowsCredentialSecretStore::new(),
            ));
            // A fixed opt-in QA directory survives per-execution AppContainer profiles.
            // Production builds cannot select their data directory through this environment variable.
            #[cfg(feature="audit-qa")]
            let data_dir=std::env::var_os("ARCADIA_QA_DATA_DIR").map(std::path::PathBuf::from).filter(|p|p.is_absolute());
            #[cfg(not(feature="audit-qa"))]
            let data_dir=app.path().app_local_data_dir().ok();
            match data_dir {
                Some(dir) => {
                    let path = dir.join("arcadia.db");
                    let monitor_app=app.handle().clone();
                    tauri::async_runtime::spawn_blocking(move || match db::Db::open(&path) {
                        Ok(db) => {state.set_ready(db.clone());tauri::async_runtime::spawn(runtime::workspace_monitor::run(db,monitor_app));},
                        Err(_) => state.set_error(),
                    });
                }
                None => state.set_error(),
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            backend_health,
            workspace_request,
            monitoring_request,
            knowledge_request,
            list_agent_conversations,
            create_agent_conversation,
            list_agent_messages,
            get_agent_model_status,
            list_model_providers,
            get_agent_turn,
            configure_agent_model,
            send_agent_message,
            retry_agent_message,
            cancel_agent_message,
            list_project_github_bindings,
            bind_project_github,
            disable_project_github,
            list_project_github_items,
            sync_project_github,
            discover_project_manifests,
            import_project_manifest,
            list_project_manifests,
            ipc::project_connection::get_project_connection,
            ipc::project_execution::get_project_execution,
            ipc::project_execution::get_project_command_run,
            check_project_health,
            create_project_manifest,
            request_project_command,
            resolve_project_command,
            stop_project_command,
            list_project_command_runs,
            ensure_project_agent,
            list_agent_mail,
            resolve_agent_mail,
            get_capability_map,
            decide_capability_link,
            resolve_capability_call,
            list_agent_read_tools,
            run_agent_read_tool,
            resume_agent_read_tool,
            get_bootstrap,
            global_search,
            get_today_projection,
            list_personal_tasks,
            get_personal_project_overview,
            get_personal_task,
            save_personal_task,
            list_personal_notes,
            get_personal_note,
            save_personal_note,
            list_file_references,
            get_file_reference,
            save_file_reference,
            open_file_reference,
            list_calendar_items,
            list_calendar_tasks,
            get_calendar_item,
            save_calendar_item,
            archive_personal_record,
            list_personal_notifications,
            sync_due_notifications,
            mark_all_personal_notifications,
            mark_personal_notification,
            list_connection_catalog,
            get_connection_credential_status,
            disconnect_connection,
            begin_google_calendar_connection,
            refresh_google_calendar_connection,
            list_rooms,
            list_projects,
            get_project,
            update_project,
            set_project_status,
            archive_project,
            list_agents,
            get_agent,
            update_agent,
            set_agent_home_room,
            archive_agent,
            create_project,
            create_agent,
            ensure_agent_embodiment,
            set_agent_embodiment_enabled,
            set_agent_status,
            save_agent,
            save_agent_profile,
            save_agent_appearance,
            list_skills,
            get_skill,
            list_agent_skills,
            create_skill,
            set_agent_skill,
            set_permission_rule,
            check_permission,
            get_permission_rules,
            list_approval_requests,
            create_memory,
            list_memory,
            get_memory,
            archive_memory,
            list_activities,
            get_activity,
            list_events,
            start_agent,
            stop_agent,
            get_runtime_state,
            run_agent_memory_read,
            resume_agent_memory_read,
            resolve_approval_request
        ])
        .run(context)
        .expect("error while running Arcádia desktop shell");
}
