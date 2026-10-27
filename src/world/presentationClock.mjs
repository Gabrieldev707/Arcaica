export function presentationClock(){
 let elapsed=0,paused=false;
 return {record(value){if(!paused)elapsed=value},pause(){paused=true},resume(){paused=false;return elapsed}};
}
