import type { AppData, Goal, Meal, SleepLog } from "../types";
import { durationBetween } from "./date";

export function mealNutrition(meal: Meal) {
  const factor = meal.grams / 100;
  return {
    calories: meal.caloriesPer100 * factor,
    protein: meal.proteinPer100 * factor,
    carbs: meal.carbsPer100 * factor,
    fat: meal.fatPer100 * factor,
  };
}

export function dailyNutrition(data: AppData, date: string) {
  return data.meals.filter((meal) => meal.date === date).reduce((total, meal) => {
    const value = mealNutrition(meal);
    return {
      calories: total.calories + value.calories,
      protein: total.protein + value.protein,
      carbs: total.carbs + value.carbs,
      fat: total.fat + value.fat,
    };
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

export function dailyWater(data: AppData, date: string): number {
  return data.waterLogs.filter((log) => log.date === date).reduce((total, log) => total + log.ml, 0);
}

export function goalProgress(goal: Goal): number {
  return goal.steps.length ? Math.round(goal.steps.filter((step) => step.done).length / goal.steps.length * 100) : goal.progress;
}

export function sleepMinutes(log: SleepLog): number {
  return durationBetween(log.bedTime, log.wakeTime);
}

export function wakeDate(log: SleepLog): string {
  return log.wakeTime.slice(0, 10);
}

export function sum<T>(items: T[], field: (item: T) => number): number {
  return items.reduce((total, item) => total + field(item), 0);
}