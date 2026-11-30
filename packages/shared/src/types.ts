export interface ScheduleItem {
    startAt: Date;
    endAt: Date;
    subject: string;
    location: string;
}

export interface DailySchedule {
    date: Date;
    dateCaption: string;
    month: number;
    day: number;
    items: ScheduleItem[];
}

export interface CardData {
    year: number;
    venue: string;
    period: {
        start: Date;
        end: Date;
    };
    schedules: DailySchedule[];
}
