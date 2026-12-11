import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#EAEAEA] bg-white px-6 py-14 text-center">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#EAEAEA] bg-[#F7F6F3] text-[#4E4D49]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#111111]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#787774]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
