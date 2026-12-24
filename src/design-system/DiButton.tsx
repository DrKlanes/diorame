import React from 'react';
import { RippleButton } from '../components/ui/ripple-button';

type DiButtonProps = React.ComponentPropsWithoutRef<typeof RippleButton>;

export const DiButton = React.forwardRef<HTMLButtonElement, DiButtonProps>(
	(props, ref) => <RippleButton ref={ref} {...props} />
);
DiButton.displayName = 'DiButton';
