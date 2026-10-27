use chrono::Utc;
use rusqlite::{params, Connection, TransactionBehavior};
use uuid::Uuid;

pub fn seed_rooms(conn: &mut Connection) -> rusqlite::Result<()> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let now = Utc::now().to_rfc3339();
    for (key, display_name) in [
        ("COMMAND", "Command"),
        ("LAB", "Lab"),
        ("WORKSHOP", "Workshop"),
        ("ACADEMY", "Academy"),
        ("STUDIO", "Studio"),
    ] {
        tx.execute(
            "INSERT INTO rooms (id,key,display_name,kind,enabled,created_at,updated_at) \
             VALUES (?1,?2,?3,?2,1,?4,?4) ON CONFLICT(key) DO NOTHING",
            params![Uuid::new_v4().to_string(), key, display_name, now],
        )?;
    }
    tx.commit()
}

pub fn seed_memory_read(conn: &mut Connection) -> rusqlite::Result<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES ('memory.read','Ler memória local do Agent ou Project autorizado','LOW','LOCAL_CORE','memory.read',1,?1,?1) ON CONFLICT(key) DO NOTHING",[now])?;
    Ok(())
}

pub fn seed_read_tools(conn:&mut Connection)->rusqlite::Result<()> {
    let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let now=Utc::now().to_rfc3339();
    for (key,description) in [
        ("memory.read","Ler memória local do Agent ou Project autorizado"),
        ("task.read","Ler tarefas locais do Agent ou Project"),
        ("note.read","Ler notas locais do Agent ou Project"),
        ("project.read","Ler Project atual"),
        ("calendar.read","Ler calendário local do Agent ou Project"),
        ("files.read","Ler referências locais do Agent ou Project"),
        ("activity.read","Ler atividade local do Agent ou Project"),
        ("github.read","Ler metadados públicos em cache de repositório associado"),
        ("repo.overview","Ver o contrato, as pastas e o README do repositório do próprio Project"),
        ("repo.list","Listar uma pasta do repositório do próprio Project"),
        ("repo.read","Ler um arquivo de texto do repositório do próprio Project"),
        ("command.runs","Ver os comandos do contrato já pedidos e a saída deles"),
        ("agent.directory","Ver os agentes dos outros projetos ligados"),
        ("agent.inbox","Ler as mensagens que outros agentes mandaram"),
        ("capability.links","Ver as ligações do próprio Project por capacidade"),
        ("capability.calls","Ver as chamadas de capacidade do próprio Project e os resultados"),
    ] {
        tx.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES (?1,?2,'LOW','LOCAL_CORE',?1,1,?3,?3) ON CONFLICT(key) DO NOTHING",params![key,description,now])?;
    }
    tx.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES ('agent.message','Mandar mensagem ao agente de outro projeto (registrada; nunca roda nada)','MEDIUM','LOCAL_CORE','agent.message',1,?1,?1) ON CONFLICT(key) DO NOTHING",params![now])?;
    tx.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES ('capability.call','Pedir para chamar uma ferramenta MCP de outro Project por uma ligação aprovada (cada chamada espera o usuário)','HIGH','LOCAL_CORE','capability.call',1,?1,?1) ON CONFLICT(key) DO NOTHING",params![now])?;
    // Asking is the whole capability: the command itself only runs after the user approves the exact line.
    tx.execute("INSERT INTO capabilities(key,description,risk,provider,required_permission,enabled,created_at,updated_at) VALUES ('command.request','Pedir ao usuário para rodar um comando do contrato do próprio Project','MEDIUM','LOCAL_CORE','command.request',1,?1,?1) ON CONFLICT(key) DO NOTHING",params![now])?;
    tx.commit()
}

pub fn seed_accessories(conn: &mut Connection) -> rusqlite::Result<()> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let now = Utc::now().to_rfc3339();
    for (key, name) in [("SENSOR", "Sensor"), ("BADGE", "Badge de função")] {
        tx.execute("INSERT INTO accessories(id,key,display_name,type,enabled,created_at,updated_at) VALUES (?1,?2,?3,?2,1,?4,?4) ON CONFLICT(key) DO NOTHING",params![Uuid::new_v4().to_string(),key,name,now])?;
    }
    tx.commit()
}
