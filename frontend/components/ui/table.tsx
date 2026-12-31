import { cn } from "@/lib/cn";

export function TableWrap({
  children,
  className,
  tableClassName,
}: {
  children: React.ReactNode;
  className?: string;
  tableClassName?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className={cn("w-full text-left text-sm", tableClassName ?? "min-w-[640px]")}>
        {children}
      </table>
    </div>
  );
}

export function Thead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="bg-gradient-to-r from-logo-blue-900 via-logo-blue-700 to-logo-blue-600">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-[11px] sm:px-5 font-bold tracking-[0.12em] whitespace-nowrap text-gold-200 uppercase",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3.5 align-middle whitespace-nowrap sm:px-5", className)}>{children}</td>;
}

export function Tr({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <tr className={cn("border-b border-slate-100 transition-colors last:border-0 hover:bg-logo-blue-50/80", className)}>
      {children}
    </tr>
  );
}
