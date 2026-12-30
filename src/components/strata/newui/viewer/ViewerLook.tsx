// The look of the diorama viewer, of the table, of «Enviar al móvil» and of the phone's screen in the new interface: only how they look. What they
// do, and the words, are theirs (viewer/, table/, send/, modals/MobileBlockScreenV2.tsx), which ask for this through viewer/look.ts. A file
// of its own with its letter, its grain and the few pictograms it uses: a phone does not download the interface to draw with.
import '@fontsource-variable/parkinsans';
import './viewer.css';
import { growGrain } from '../grain';

growGrain();

export { PhoneScreen } from './PhoneScreen';
export { Act, Acts, Progress } from './pieces';
export { Code, PanelRoom, Receiving, ReceiveFailed, SendBox, Unavailable, WindowPage, QR_LOGO } from './SendPieces';
export { CameraControls, Elsewhere, TableCard, TableComing } from './TablePieces';
export { ViewerInside, ViewerOutside } from './ViewerPieces';
