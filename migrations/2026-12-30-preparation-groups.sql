ALTER TABLE trip_guide_checklist ADD COLUMN category TEXT NOT NULL DEFAULT 'other';
ALTER TABLE trip_guide_checklist ADD COLUMN timing TEXT NOT NULL DEFAULT 'before';
UPDATE trip_guide_checklist SET category=CASE
 WHEN id IN ('check-01','check-10','prep-trip-14','prep-trip-15','prep-trip-16','prep-trip-17') THEN 'transport'
 WHEN id IN ('check-05','check-11','check-12','prep-trip-18','prep-trip-19','prep-trip-22','prep-trip-23','prep-trip-25','prep-trip-26') THEN 'packing'
 WHEN id IN ('check-02','check-03','check-04','check-13') THEN 'booking'
 WHEN id IN ('check-06','check-07','check-08','check-09','prep-trip-20','prep-trip-21','prep-trip-24') THEN 'planning'
 ELSE 'other' END,
 timing=CASE
 WHEN id IN ('check-02','check-08','prep-trip-16','prep-trip-17') THEN 'day2'
 WHEN id IN ('check-03','check-04','check-11','prep-trip-24','prep-trip-25','prep-trip-26') THEN 'day3'
 WHEN id IN ('check-06','check-07','prep-trip-14','prep-trip-19') THEN 'day1'
 ELSE 'before' END;
