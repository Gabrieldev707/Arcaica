//! Owned process trees. Windows creates the process inside a kill-on-close Job Object atomically.
//! Only the three stdio handles are inherited. Closing the host closes the job and its descendants.
use std::{collections::BTreeMap, io, path::Path, process::ExitStatus};
#[cfg(windows)]
use std::{fs::File, os::windows::{ffi::OsStrExt, io::{AsRawHandle, FromRawHandle, OwnedHandle}, process::ExitStatusExt}};
#[cfg(windows)]
use windows_sys::Win32::{Foundation::*, Security::SECURITY_ATTRIBUTES, System::{JobObjects::*, Pipes::CreatePipe, Threading::*}};

#[cfg(windows)]
pub type ProcessInput = File;
#[cfg(not(windows))]
pub type ProcessInput = std::process::ChildStdin;
#[cfg(windows)]
type ProcessOutput = File;
#[cfg(not(windows))]
type ProcessOutput = std::process::ChildStdout;
#[cfg(windows)]
type ProcessError = File;
#[cfg(not(windows))]
type ProcessError = std::process::ChildStderr;

pub struct OwnedProcess {
    pub stdin: Option<ProcessInput>,
    pub stdout: Option<ProcessOutput>,
    pub stderr: Option<ProcessError>,
    #[cfg(windows)] process: OwnedHandle,
    #[cfg(windows)] job: OwnedHandle,
    #[cfg(not(windows))] child: std::process::Child,
}
impl OwnedProcess {
    #[cfg(windows)]
    pub fn spawn(line: &str, dir: &Path, env: &BTreeMap<String,String>) -> io::Result<Self> {
        fn wide(s: &std::ffi::OsStr) -> Vec<u16> { s.encode_wide().chain(Some(0)).collect() }
        fn handle(raw: HANDLE) -> io::Result<OwnedHandle> {
            if raw.is_null() || raw == INVALID_HANDLE_VALUE { Err(io::Error::last_os_error()) }
            // SAFETY: a newly created, non-null owned Windows handle.
            else { Ok(unsafe {OwnedHandle::from_raw_handle(raw)}) }
        }
        fn pipe(parent_reads: bool) -> io::Result<(OwnedHandle, OwnedHandle)> {
            let mut read = std::ptr::null_mut(); let mut write = std::ptr::null_mut();
            let sa = SECURITY_ATTRIBUTES {nLength:std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,lpSecurityDescriptor:std::ptr::null_mut(),bInheritHandle:1};
            // SAFETY: valid output pointers and a correctly sized security descriptor.
            if unsafe {CreatePipe(&mut read,&mut write,&sa,0)} == 0 {return Err(io::Error::last_os_error())}
            let (read,write)=(handle(read)?,handle(write)?);
            let parent=if parent_reads {&read}else{&write};
            if unsafe {SetHandleInformation(parent.as_raw_handle(),HANDLE_FLAG_INHERIT,0)} == 0 {return Err(io::Error::last_os_error())}
            Ok((read,write))
        }
        // SAFETY: FFI structs are zero-initializable; pointers below remain live until CreateProcessW returns.
        unsafe {
            let job=handle(CreateJobObjectW(std::ptr::null(),std::ptr::null()))?;
            let mut limits:JOBOBJECT_EXTENDED_LIMIT_INFORMATION=std::mem::zeroed();
            limits.BasicLimitInformation.LimitFlags=JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if SetInformationJobObject(job.as_raw_handle(),JobObjectExtendedLimitInformation,&limits as *const _ as _,std::mem::size_of_val(&limits) as u32)==0 {return Err(io::Error::last_os_error())}
            let (input,stdin)=pipe(false)?;let (stdout,output)=pipe(true)?;let (stderr,error)=pipe(true)?;
            let mut bytes=0;
            InitializeProcThreadAttributeList(std::ptr::null_mut(),2,0,&mut bytes);
            let mut storage=vec![0usize;bytes.div_ceil(std::mem::size_of::<usize>())];
            let list=storage.as_mut_ptr() as LPPROC_THREAD_ATTRIBUTE_LIST;
            if InitializeProcThreadAttributeList(list,2,0,&mut bytes)==0 {return Err(io::Error::last_os_error())}
            struct Attributes(LPPROC_THREAD_ATTRIBUTE_LIST);
            impl Drop for Attributes {fn drop(&mut self){unsafe{DeleteProcThreadAttributeList(self.0)}}}
            let _attributes=Attributes(list);
            let jobs=[job.as_raw_handle()];let inherited=[input.as_raw_handle(),output.as_raw_handle(),error.as_raw_handle()];
            if UpdateProcThreadAttribute(list,0,PROC_THREAD_ATTRIBUTE_JOB_LIST as usize,jobs.as_ptr() as _,std::mem::size_of_val(&jobs),std::ptr::null_mut(),std::ptr::null())==0
                || UpdateProcThreadAttribute(list,0,PROC_THREAD_ATTRIBUTE_HANDLE_LIST as usize,inherited.as_ptr() as _,std::mem::size_of_val(&inherited),std::ptr::null_mut(),std::ptr::null())==0 {return Err(io::Error::last_os_error())}
            let executable=Path::new(&std::env::var_os("SystemRoot").ok_or_else(||io::Error::other("SystemRoot unavailable"))?).join("System32").join("cmd.exe");
            let app=wide(executable.as_os_str());let directory=wide(dir.as_os_str());
            let command=format!("\"{}\" /D /S /C \"{line}\"",executable.display());
            let mut command=wide(std::ffi::OsStr::new(&command));
            let mut environment:BTreeMap<String,(std::ffi::OsString,std::ffi::OsString)>=std::env::vars_os().map(|(k,v)|(k.to_string_lossy().to_uppercase(),(k,v))).collect();
            for (k,v) in env {environment.insert(k.to_uppercase(),(k.into(),v.into()));}
            let mut block=Vec::new();for (_, (k,v)) in environment {let mut entry=k;entry.push("=");entry.push(v);block.extend(wide(&entry));}block.push(0);
            let mut startup:STARTUPINFOEXW=std::mem::zeroed();startup.StartupInfo.cb=std::mem::size_of_val(&startup) as u32;
            startup.StartupInfo.dwFlags=STARTF_USESTDHANDLES;startup.StartupInfo.hStdInput=input.as_raw_handle();startup.StartupInfo.hStdOutput=output.as_raw_handle();startup.StartupInfo.hStdError=error.as_raw_handle();startup.lpAttributeList=list;
            let mut info:PROCESS_INFORMATION=std::mem::zeroed();
            if CreateProcessW(app.as_ptr(),command.as_mut_ptr(),std::ptr::null(),std::ptr::null(),1,EXTENDED_STARTUPINFO_PRESENT|CREATE_UNICODE_ENVIRONMENT|CREATE_NO_WINDOW,block.as_ptr() as _,directory.as_ptr(),&startup.StartupInfo,&mut info)==0 {return Err(io::Error::last_os_error())}
            let process=handle(info.hProcess)?;let _thread=handle(info.hThread)?;
            Ok(Self{stdin:Some(File::from(stdin)),stdout:Some(File::from(stdout)),stderr:Some(File::from(stderr)),process,job})
        }
    }
    #[cfg(not(windows))]
    pub fn spawn(line:&str,dir:&Path,env:&BTreeMap<String,String>)->io::Result<Self>{
        use std::process::{Command,Stdio};
        let mut child=Command::new("sh").args(["-c",line]).current_dir(dir).envs(env).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn()?;
        Ok(Self{stdin:child.stdin.take(),stdout:child.stdout.take(),stderr:child.stderr.take(),child})
    }
    #[cfg(windows)]
    pub fn try_wait(&mut self)->io::Result<Option<ExitStatus>>{
        unsafe{match WaitForSingleObject(self.process.as_raw_handle(),0){WAIT_TIMEOUT=>Ok(None),WAIT_OBJECT_0=>{let mut code=0;if GetExitCodeProcess(self.process.as_raw_handle(),&mut code)==0{Err(io::Error::last_os_error())}else{Ok(Some(ExitStatus::from_raw(code)))}},_=>Err(io::Error::last_os_error())}}
    }
    #[cfg(not(windows))]
    pub fn try_wait(&mut self)->io::Result<Option<ExitStatus>>{self.child.try_wait()}
    pub fn terminate(&mut self){
        #[cfg(windows)] unsafe{TerminateJobObject(self.job.as_raw_handle(),1);WaitForSingleObject(self.process.as_raw_handle(),5000);}
        #[cfg(not(windows))] {let _=self.child.kill();let _=self.child.wait();}
    }
}
impl Drop for OwnedProcess {fn drop(&mut self){self.terminate();}}
#[cfg(all(test,windows))]
mod tests {
    use super::*;
    use std::{io::Read,process::{Command,Stdio},time::{Duration,Instant}};
    fn alive(pid:u32)->bool {unsafe {let h=OpenProcess(0x00100000,0,pid);if h.is_null(){return false}let running=WaitForSingleObject(h,0)==WAIT_TIMEOUT;CloseHandle(h);running}}
    #[test]
    fn host_fixture() {
        let Some(dir)=std::env::var_os("ARCADIA_PROCESS_TEST_ROOT") else{return};
        let dir=std::path::PathBuf::from(dir);
        let code="import os,time;open('child.pid','w').write(str(os.getpid()));time.sleep(45)";
        let _child=OwnedProcess::spawn(&format!("python -c \"{code}\""),&dir,&Default::default()).unwrap();
        std::thread::sleep(Duration::from_secs(45));
    }
    #[test]
    fn killing_host_kills_its_owned_process_tree() {
        let root=tempfile::tempdir().unwrap();
        let mut host=Command::new(std::env::current_exe().unwrap()).args(["--exact","infrastructure::process_tree::tests::host_fixture","--nocapture"]).env("ARCADIA_PROCESS_TEST_ROOT",root.path()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().unwrap();
        let deadline=Instant::now()+Duration::from_secs(10);
        while !root.path().join("child.pid").exists() && Instant::now()<deadline {std::thread::sleep(Duration::from_millis(30));}
        let pid=std::fs::read_to_string(root.path().join("child.pid")).ok().and_then(|v|v.parse::<u32>().ok());
        let _=host.kill();let _=host.wait();
        let pid=pid.expect("owned child must reach ready before host termination");
        let deadline=Instant::now()+Duration::from_secs(3);
        while alive(pid)&&Instant::now()<deadline{std::thread::sleep(Duration::from_millis(20));}
        assert!(!alive(pid),"child survived abrupt host termination");
    }
    #[test]
    fn completed_shell_cannot_keep_a_descendants_pipe_open() {
        let root=tempfile::tempdir().unwrap();
        let code="import subprocess;subprocess.Popen(['python','-c','import time;time.sleep(30)']);print('done',flush=True)";
        let mut child=OwnedProcess::spawn(&format!("python -c \"{code}\""),root.path(),&Default::default()).unwrap();
        drop(child.stdin.take());let mut stdout=child.stdout.take().unwrap();
        let (tx,rx)=std::sync::mpsc::channel();std::thread::spawn(move||{let mut text=String::new();let _=stdout.read_to_string(&mut text);let _=tx.send(text);});
        let deadline=Instant::now()+Duration::from_secs(10);
        while child.try_wait().unwrap().is_none()&&Instant::now()<deadline{std::thread::sleep(Duration::from_millis(20));}
        child.terminate();
        assert!(rx.recv_timeout(Duration::from_secs(2)).unwrap().contains("done"));
    }
}
