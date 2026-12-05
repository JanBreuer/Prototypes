// Only intentional business inputs count, not default controls, role IDs or navigation state.
const filled=v=>typeof v==='string'?v.trim()!=='':typeof v==='number'&&Number.isFinite(v);
const any=(o,fields)=>fields.split(' ').some(k=>filled(o?.[k]));
const numericStep='before savedPct future rules errorRate rework aiError aiRework depRate depMinutes inputTokens outputTokens calls';
export function hasCaseData(p){
 if(p?.format==='AI-or-Nay-guided-v3.3'){
  const d=p.guidedDraft;if(!d)return false;
  return any(d,'case volume horizon description owner dayRate grossLoad dayHours fulltime realization platform sharedCount sharedSetup sharedOpex complexity integrations dataReady contractFee flatIncluded currentTech remainingTech extraSetup extraOpex deploymentType modelStrategy maintenanceShare')||(Array.isArray(d.roles)&&d.roles.some(r=>any(r,'name rate')||r?.salaryType&&r.salaryType!=='hour'||(Array.isArray(r?.steps)&&r.steps.some(s=>any(s,'name mode billing model '+numericStep)))));
 }
 if(p?.format==='AI-or-Nay-engine-v3.3'){
  return any(p.inputs,'caseName volume owner kpi description rulesName rulesDescription fulltime dayHours grossLoad dayRate costDevelopment costIntegration costData costTraining costGovernance costHosting costLicense costMaintenance costMonitoring costOperations rulesSetup rulesOpex currentTechMonthly remainingTechMonthly cashExtra portfolioCount portfolioCustomShare portfolioSetup portfolioOpex portfolioOtherBenefit portfolioOtherSetup portfolioOtherOpex contractFee caseSetupOverride caseOpexOverride extraCoordDays extraCoordRate extraDependencyOpex')||any(p.ranges,'horizon realization')||(Array.isArray(p.staff)&&p.staff.some(r=>any(r,'name rate amount')||r?.salaryType&&r.salaryType!=='hour'))||(Array.isArray(p.steps)&&p.steps.some(s=>any(s,'name mode model rulesSavedPct effortShare '+numericStep)));
 }
 return false;
}
