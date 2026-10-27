use super::{filesystem::{self,SafePath},file_inventory};
use crate::domain::{workspace::WorkspaceSource,AppError,AppResult};
pub struct FoundProject{pub path:String,pub name:String,pub identity:String,pub marker:String}
pub struct DiscoveryScan{pub projects:Vec<FoundProject>,pub partial:bool,pub _guards:Vec<SafePath>}
pub fn scan(source:&WorkspaceSource)->AppResult<DiscoveryScan>{
 let root=filesystem::open_source(source)?;let mut out=DiscoveryScan{projects:vec![],partial:false,_guards:vec![]};
 let entries=std::fs::read_dir(&root.path).map_err(|_|AppError::Unavailable)?;let mut names=vec![];
 for (i,entry) in entries.enumerate(){if i>=2000{out.partial=true;break}match entry{Ok(e)=>names.push(e.file_name()),Err(_)=>out.partial=true}}
 names.sort();for name in names{let Some(name)=name.to_str()else{out.partial=true;continue};if filesystem::relative(name).is_err()||file_inventory::excluded(name){continue}
  let p=root.path.join(name);let meta=match std::fs::symlink_metadata(&p){Ok(m)=>m,Err(_)=>{out.partial=true;continue}};if !meta.is_dir()||meta.file_type().is_symlink(){continue}
  #[cfg(windows)]{use std::os::windows::fs::MetadataExt;if meta.file_attributes()&0x400!=0{continue}}
  let child=match root.child(name,true){Ok(g)=>g,Err(_)=>{out.partial=true;continue}};let mut marker=None;
  for key in [".git","package.json","Cargo.toml","pyproject.toml","go.mod","pom.xml"]{let path=child.path.join(key);let m=match std::fs::symlink_metadata(path){Ok(m)=>m,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>continue,Err(_)=>{out.partial=true;continue}};match child.child(key,m.is_dir()){Ok(_)=>{marker=Some(key);break},Err(_)=>out.partial=true}}
  if let Some(marker)=marker{if out.projects.len()>=500{out.partial=true;break}out.projects.push(FoundProject{path:name.into(),name:name.chars().take(120).collect(),identity:child.identity.clone(),marker:marker.into()});out._guards.push(child)}
 }out._guards.push(root);Ok(out)
}
