import { forwardRef } from 'react';

/**
 * Primary call-to-action. A solid porcelain clay pill; pass `variant="ghost"` for
 * the quieter clay sibling. Hover and press feedback come from the clay system.
 */
const VenomButton = forwardRef(function VenomButton(
  {
    as: Tag = 'button',
    variant = 'solid',
    type,
    className = '',
    children,
    ...props
  },
  ref
) {
  const base =
    variant === 'ghost'
      ? 'clay-btn clay-btn-ghost'
      : 'clay-btn clay-btn-accent';

  return (
    <Tag
      ref={ref}
      type={Tag === 'button' ? type ?? 'button' : type}
      className={`${base} inline-flex items-center justify-center gap-2 font-semibold leading-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
});

export default VenomButton;
