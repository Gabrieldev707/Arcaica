import {Github,PlugZap} from 'lucide-react';
import calendar from './service-icons/calendar.png';
import gmail from './service-icons/gmail.png';
import drive from './service-icons/drive.png';
import notion from './service-icons/notion.svg';import slack from './service-icons/slack.svg';import discord from './service-icons/discord.svg';import onedrive from './service-icons/onedrive.svg';import outlook from './service-icons/outlook.svg';import linear from './service-icons/linear.svg';

const images:Record<string,string>={'google-calendar':calendar,'google-drive':drive,gmail,notion,slack,discord,onedrive,outlook,linear};
export function ServiceIcon({service,className=''}:{service:string;className?:string}){
 const src=images[service];
 return <span className={`service-icon ${className}`} data-service={service} aria-hidden="true">
  {src?<img src={src} alt="" width="32" height="32"/>:service==='github'?<Github size={30} fill="currentColor" strokeWidth={1.2}/>:service==='figma'?<svg viewBox="0 0 38 56" width="26" height="36"><path fill="#F24E1E" d="M10 0h9v19h-9a9.5 9.5 0 0 1 0-19"/><path fill="#FF7262" d="M19 0h9a9.5 9.5 0 0 1 0 19h-9"/><path fill="#A259FF" d="M10 19h9v18h-9a9 9 0 0 1 0-18"/><circle fill="#1ABCFE" cx="28" cy="28" r="9"/><path fill="#0ACF83" d="M10 37h9v9.5a9.5 9.5 0 1 1-9-9.5"/></svg>:<PlugZap size={28}/>}
 </span>;
}
