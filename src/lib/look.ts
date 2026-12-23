const buttonLook = {
  solid: 'bg-ink text-white hover:bg-ink/85',
  outline: 'bg-panel ring-1 ring-ink/12 ring-inset hover:bg-ink/[0.045]',
};

export type ButtonVariant = keyof typeof buttonLook;

/** Shared by buttons and by links that look like one. */
export const buttonClass = (variant: ButtonVariant) =>
  `inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 font-medium whitespace-nowrap transition duration-200 ease-soft active:scale-[0.97] disabled:cursor-default disabled:opacity-40 disabled:active:scale-100 ${buttonLook[variant]}`;
