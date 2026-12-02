"use client";

import { Button } from "@/ui/atoms";
import { TZDate } from '@date-fns/tz';
import { addDays, addMonths, getMonth, getYear, setMonth, setYear, eachDayOfInterval, format, isBefore, startOfDay, startOfMonth } from "date-fns-jalali";
import { IconChevronDown, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useState, useEffect, useMemo } from "react";

type CalendarProps = {
  selectedDates: Date[];
  onSelectDates: (dates: Date[]) => void;
  minSelectableDate?: Date;
  disabledDates?: Date[];
  onViewMonthChange?: (daysInMonth: Date[]) => void;
  /** «امروز» picks today (single-day pickers); otherwise it only brings today's month into view. */
  todayPicks?: boolean;
};

const monthNames: string[] = Array.from({ length: 12 }, (_, i) => format(setMonth(new Date(2024, 5, 1), i), "LLLL"));
const daysInWeek: string[] = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export function Calendar({
  selectedDates,
  onSelectDates,
  minSelectableDate,
  disabledDates = [],
  onViewMonthChange,
  todayPicks = false,
}: CalendarProps) {
  const now = TZDate.tz('Asia/Tehran', new Date());
  const defaultMinDate: Date = startOfDay(now);
  const minDate: Date = minSelectableDate
    ? startOfDay(minSelectableDate)
    : defaultMinDate;
  const today: Date = startOfDay(now);
  // Open on the chosen day, so a far-off date (a birthday) needs no paging.
  const [viewMonth, setViewMonth] = useState<Date>(selectedDates[0] ?? today);
  const years: number[] = useMemo(() => {
    const first = getYear(minDate);
    const last = Math.max(getYear(today) + 10, getYear(viewMonth));
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  }, [minDate, today, viewMonth]);

  // Calculate the first day of the month and its day-of-week (1-7)
  const daysInMonth: Date[] = useMemo(() => {
    const firstDayOfMonth: Date = startOfMonth(viewMonth);
    const dayOfWeek: number = firstDayOfMonth.getDay();
    const startDay = addDays(firstDayOfMonth, - (dayOfWeek + 1));
    const endDay = addDays(startDay, 41);
    const daysInMonth: Date[] = eachDayOfInterval({
      start: startDay,
      end: endDay,
    });
    return daysInMonth;
  }, [viewMonth]);

  // Call onViewMonthChange when viewMonth or daysInMonth changes
  useEffect(() => {
    if (onViewMonthChange) {
      onViewMonthChange(daysInMonth);
    }
  }, [daysInMonth, onViewMonthChange]);

  // Helper function to check if a date is disabled
  const isDateDisabled = (date: Date): boolean => {
    return disabledDates.some((disabledDate) =>
      format(disabledDate, "yyyy-MM-dd") === format(date, "yyyy-MM-dd")
    );
  };

  const sameDay = (a: Date, b: Date) => format(a, "yyyy-MM-dd") === format(b, "yyyy-MM-dd");
  const goToday = () => {
    setViewMonth(today);
    const picked = selectedDates.some((d) => sameDay(d, today));
    if (todayPicks && !picked && !isBefore(today, minDate) && !isDateDisabled(today)) {
      onSelectDates([...selectedDates, today]);
    }
  };

  const toggleDateSelection = (date: Date) => {
    if (isBefore(date, minDate) || isDateDisabled(date)) return;    // check both conditions
    onSelectDates(
      selectedDates.some((d) => format(d, "yyyy-MM-dd") === format(date, "yyyy-MM-dd"))
        ? selectedDates.filter((d) => format(d, "yyyy-MM-dd") !== format(date, "yyyy-MM-dd"))
        : [...selectedDates, date]
    );
  };

  const selectClass =
    "appearance-none cursor-pointer rounded-lg bg-transparent py-1 ps-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

  return (
    <div className="bg-white rounded-2xl w-full h-full space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <Button variant="ghost" className="!px-2" size="sm" aria-label="ماه قبل" title="ماه قبل" onClick={() => setViewMonth(addMonths(viewMonth, -1))}>
          <IconChevronRight className="size-5" />
        </Button>
        <div className="flex items-center gap-1">
          <div className="relative">
            <select className={selectClass} style={{ paddingInlineEnd: "1.5rem" }} aria-label="ماه" value={getMonth(viewMonth)} onChange={(e) => setViewMonth(setMonth(viewMonth, Number(e.target.value)))}>
              {monthNames.map((name, i) => (
                <option key={name} value={i}>{name}</option>
              ))}
            </select>
            <IconChevronDown className="pointer-events-none absolute end-0.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          </div>
          <div className="relative">
            <select className={selectClass} style={{ paddingInlineEnd: "1.5rem" }} aria-label="سال" value={getYear(viewMonth)} onChange={(e) => setViewMonth(setYear(viewMonth, Number(e.target.value)))}>
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <IconChevronDown className="pointer-events-none absolute end-0.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          </div>
          <button type="button" className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-100" onClick={goToday}>
            امروز
          </button>
        </div>
        <Button variant="ghost" className="!px-2" size="sm" aria-label="ماه بعد" title="ماه بعد" onClick={() => setViewMonth(addMonths(viewMonth, 1))}>
          <IconChevronLeft className="size-5" />
        </Button>
      </div>

      <div className="grid grid-cols-7 text-center text-sm font-medium">
        {daysInWeek.map((day, i) => (
          <div key={day} className={`py-1 ${i === 6 ? "text-rose-400" : "text-slate-400"}`}>
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {daysInMonth.map((date, index) => {
          const isPast: boolean = isBefore(date, minDate);
          const isDisabled: boolean = isDateDisabled(date);
          const isSelected: boolean = selectedDates.some((d) => sameDay(d, date));
          const isToday: boolean = sameDay(date, today);
          const outside: boolean = format(date, "yyyy-M") !== format(viewMonth, "yyyy-M");
          const friday: boolean = date.getDay() === 5;
          const tone = outside
            ? friday ? "font-normal text-rose-400 opacity-50" : "font-normal text-slate-300"
            : friday ? "font-semibold text-rose-500" : "font-semibold text-slate-800";
          return (
            <Button
              key={index}
              variant={isSelected ? "primary" : "ghost"}
              className={[
                "min-h-9 rounded-xl px-0 lg:min-h-9",
                isSelected ? "" : tone,
                isToday && !isSelected ? "bg-slate-100 ring-1 ring-inset ring-brand-400" : "",
              ].join(" ")}
              disabled={isPast || isDisabled}
              onClick={() => toggleDateSelection(date)}
            >
              {format(date, "d")}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
