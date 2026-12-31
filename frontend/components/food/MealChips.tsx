import { Chip, ChipRow } from "@/components/food/Chip";
import { MEAL_LABELS } from "@/lib/food/meals";
import { type Meal, MEALS } from "@/lib/food/types";

interface MealChipsProps {
  value: Meal;
  onChange: (meal: Meal) => void;
}

/** Picks which meal an entry belongs to. */
export function MealChips({ value, onChange }: MealChipsProps) {
  return (
    <ChipRow role="group" aria-label="Meal">
      {MEALS.map((meal) => (
        <Chip
          key={meal}
          pressed={meal === value}
          onClick={() => onChange(meal)}
          className="grow px-3"
        >
          {MEAL_LABELS[meal]}
        </Chip>
      ))}
    </ChipRow>
  );
}
