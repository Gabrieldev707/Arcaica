import type {IndexCoverage} from './types';
import {describeIndexCoverage} from './indexCoverage.mjs';
import './indexCoverage.css';
export function IndexCoverageBadge({coverage,details=false}:{coverage?:IndexCoverage;details?:boolean}){
 const description=describeIndexCoverage(coverage);if(!description)return null;
 return <span className="index-coverage" data-state={coverage!.state} data-tone={description.tone} title={description.detail} aria-label={'Indexação local: '+description.label+'. '+description.detail}><span className="index-coverage-label">{description.label}</span>{details&&<small>{description.detail}</small>}</span>;
}
