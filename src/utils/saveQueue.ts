// One save at a time. Two writes of the same file at once finish in any order: with a slow disk the older one could
// land last and leave the file behind the drawing, which by then counted as saved.
let tail: Promise<void> = Promise.resolve();
let waiting = 0;

/** Saves asked for that have not started writing yet. */
export const savesWaiting = (): number => waiting;

/** Once the saves asked for so far are written. */
export const savesDone = (): Promise<void> => tail;

/** Runs `job` once every save before it has ended, well or badly. */
export function inTurn(job: () => Promise<void>): Promise<void> {
	waiting++;
	const run = tail.then(() => { waiting--; return job(); });
	tail = run.catch(() => {});
	return run;
}
