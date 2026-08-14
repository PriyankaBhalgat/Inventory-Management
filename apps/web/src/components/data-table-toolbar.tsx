import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState } from "react";

interface DataTableToolbarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  children?: React.ReactNode;
  debounceMs?: number;
}

export function DataTableToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters,
  children,
  debounceMs = 300,
}: DataTableToolbarProps) {
  const router = useRouter();
  const [localValue, setLocalValue] = useState(search ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalValue(search ?? "");
  }, [search]);

  const handleChange = (value: string) => {
    setLocalValue(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (onSearchChange) {
        onSearchChange(value);
      } else {
        const next = new URLSearchParams(window.location.search);
        if (value) next.set("search", value);
        else next.delete("search");
        next.delete("page");
        router.push(`?${next.toString()}`);
      }
    }, debounceMs);
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={localValue}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="pl-8"
          />
        </div>
        {filters}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}