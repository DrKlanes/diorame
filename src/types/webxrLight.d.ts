// WebXR Lighting Estimation: what @types/webxr does not have. Only what components/strata/table/arTable.ts uses.
interface XRLightProbe extends EventTarget { readonly probeSpace: XRSpace }
interface XRLightEstimate { readonly primaryLightDirection: DOMPointReadOnly; readonly primaryLightIntensity: DOMPointReadOnly }
interface XRSession { requestLightProbe?(): Promise<XRLightProbe> }
interface XRFrame { getLightEstimate?(probe: XRLightProbe): XRLightEstimate | null }
