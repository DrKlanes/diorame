import React from 'react';

/**
 * The diorama viewer over the editor (v3.31.28). Without it, a viewer that fails to load or throws reaches the app's
 * root boundary, which replaces the whole editor with the error screen: the drawing underneath would go with it.
 * Here the viewer just closes (`onFail`) and the editor stays.
 */
export class ViewerBoundary extends React.Component<{ onFail: () => void; children: React.ReactNode }, { failed: boolean }> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	componentDidCatch() {
		this.props.onFail();
	}
	render() {
		return this.state.failed ? null : this.props.children;
	}
}
