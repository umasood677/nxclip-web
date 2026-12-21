/** Approval is a saved reference decision, distinct from image generation or availability. */
export function ReferenceApprovalTag({approved}:{approved:boolean}){
 return <span className="vf-approval-tag" data-approved={approved}>{approved?'Approved':'Not-Approved'}</span>;
}
