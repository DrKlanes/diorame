import { TYPE, dk, T } from '../../../design-system/tokens';
import { useProjectNameField } from '../../../hooks/useProjectNameField';
import { useTopBarRoom } from '../../../hooks/useTopBarRoom';

interface ProjectNameButtonProps { dark: boolean; }

const NAME_WIDTH = 150;
const NAME_WIDTH_NARROW = 64;   // upright tablets (hooks/useTopBarRoom.ts): the bar did not fit the screen

export function ProjectNameButton({ dark }: ProjectNameButtonProps) {
	const { displayedName, editing, draft, setDraft, inputRef, start, commit, cancel } = useProjectNameField();
	const nameWidth = useTopBarRoom() === 'wide' ? NAME_WIDTH : NAME_WIDTH_NARROW;
	const iconColor = dk(dark, T.dark, T.textDark) as string;

	// Wrapper constrains both display and edit modes to the same fixed width,
	// preventing the pill from growing when switching to edit mode.
	return (
		<div style={{ width: nameWidth, flexShrink: 0, overflow: 'hidden' }}>
			{editing ? (
				<input
					ref={inputRef}
					autoFocus
					value={draft}
					onChange={e => setDraft(e.target.value)}
					onBlur={commit}
					onKeyDown={e => {
						if (e.key === 'Enter') commit();
						if (e.key === 'Escape') cancel();
					}}
					style={{
						width: '100%',
						boxSizing: 'border-box',
						background: 'transparent',
						border: 'none',
						outline: 'none',
						fontFamily: TYPE.manrope,
						fontSize: 13,
						fontWeight: 600,
						color: iconColor,
						padding: '0 8px',
					}}
				/>
			) : (
				<button
					onClick={start}
					style={{
						width: '100%',
						background: 'transparent',
						border: 'none',
						cursor: 'text',
						fontFamily: TYPE.manrope,
						fontSize: 13,
						fontWeight: 600,
						color: iconColor,
						padding: '0 8px',
						overflow: 'hidden',
						textOverflow: 'ellipsis',
						whiteSpace: 'nowrap',
						textAlign: 'left',
					}}
				>
					{displayedName}
				</button>
			)}
		</div>
	);
}
