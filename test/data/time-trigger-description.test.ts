import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { Condition, Trigger } from "../../src/data/automation";
import {
  describeCondition,
  describeTrigger,
} from "../../src/data/automation_i18n";
import {
  DateFormat,
  FirstWeekday,
  NumberFormat,
  TimeFormat,
  TimeZone,
} from "../../src/data/translation";
import en from "../../src/translations/en.json";
import type { HomeAssistant, HomeAssistantFormatters } from "../../src/types";

// A time like `at: "09:00"` is a wall clock time in the server time zone, the
// one the automation runs in. Its description must show that same time, also
// for a user whose profile follows the browser's time zone, so it matches the
// editor fields.

type TranslationNode = string | { [key: string]: TranslationNode };

const localize = (key: string, values?: Record<string, unknown>) => {
  const message = key
    .split(".")
    .reduce<TranslationNode | undefined>(
      (translations, part) =>
        typeof translations === "object" ? translations[part] : undefined,
      en as TranslationNode
    );
  return typeof message === "string"
    ? (new IntlMessageFormat(message, "en").format(values) as string)
    : "";
};

// UTC+14, so it differs from the time zone the tests run in
const SERVER_TIME_ZONE = "Pacific/Kiritimati";

const locale = (timeZone: TimeZone) => ({
  language: "en",
  number_format: NumberFormat.language,
  time_format: TimeFormat.twenty_four,
  date_format: DateFormat.language,
  first_weekday: FirstWeekday.language,
  time_zone: timeZone,
});

const config = {
  time_zone: SERVER_TIME_ZONE,
} as unknown as HomeAssistant["config"];

const formatters = {} as HomeAssistantFormatters;

const trigger = (at: string, timeZone: TimeZone) =>
  describeTrigger(
    { trigger: "time", at } as Trigger,
    [],
    localize,
    locale(timeZone),
    config,
    {},
    {},
    formatters
  );

const condition = (after: string, timeZone: TimeZone) =>
  describeCondition(
    { condition: "time", after } as Condition,
    [],
    localize,
    locale(timeZone),
    config,
    {},
    {},
    formatters
  );

describe("time trigger and condition descriptions", () => {
  it.each([TimeZone.local, TimeZone.server])(
    "show the configured time with the %s time zone option",
    (timeZone) => {
      expect(trigger("09:00", timeZone)).toContain("09:00");
      expect(trigger("21:30:15", timeZone)).toContain("21:30:15");
      expect(condition("07:45", timeZone)).toContain("07:45");
    }
  );
});
