import {
  HouseholdCommandType,
  UnknownHouseholdOperationError,
  type HouseholdCommand,
  type HouseholdError,
} from "@contracts/household-public";
import type { HouseholdCommandBus } from "@contracts/household-server";
import type { Context } from "@contracts/shared-kernel/server";
import type { HouseholdWriteRepository } from "@modules/household-write-model";
import { errAsync, type ResultAsync } from "neverthrow";

import {
  CreateCategoryHandler,
  ReorderCategoriesHandler,
  UpdateCategoryHandler,
} from "./handlers/category-handlers";
import {
  GenerateMonthlyReviewHandler,
  type ReviewDependencies,
} from "./handlers/generate-monthly-review-handler";
import { RenameAccountHandler } from "./handlers/rename-account-handler";
import { SaveAccountBalancesHandler } from "./handlers/save-account-balances-handler";
import { SaveCategoryExpensesHandler } from "./handlers/save-category-expenses-handler";
import { SaveDailyExpensesHandler } from "./handlers/save-daily-expenses-handler";
import { SaveMonthlyIncomeHandler } from "./handlers/save-monthly-income-handler";
import { SaveMonthlyMemoHandler } from "./handlers/save-monthly-memo-handler";
import type { Clock } from "./handlers/shared";

export class HouseholdCommandBusImpl implements HouseholdCommandBus {
  private readonly saveDailyExpenses: SaveDailyExpensesHandler;
  private readonly saveCategoryExpenses: SaveCategoryExpensesHandler;
  private readonly saveMonthlyIncome: SaveMonthlyIncomeHandler;
  private readonly saveAccountBalances: SaveAccountBalancesHandler;
  private readonly saveMonthlyMemo: SaveMonthlyMemoHandler;
  private readonly createCategory: CreateCategoryHandler;
  private readonly updateCategory: UpdateCategoryHandler;
  private readonly reorderCategories: ReorderCategoriesHandler;
  private readonly renameAccount: RenameAccountHandler;
  private readonly generateMonthlyReview: GenerateMonthlyReviewHandler;

  /** review を渡さなければ、AI 家計レビューの作成は「未設定」として断る */
  constructor(
    repository: HouseholdWriteRepository,
    clock: Clock = () => new Date(),
    review: ReviewDependencies | null = null,
  ) {
    this.saveDailyExpenses = new SaveDailyExpensesHandler(repository, clock);
    this.saveCategoryExpenses = new SaveCategoryExpensesHandler(repository, clock);
    this.saveMonthlyIncome = new SaveMonthlyIncomeHandler(repository, clock);
    this.saveAccountBalances = new SaveAccountBalancesHandler(repository, clock);
    this.saveMonthlyMemo = new SaveMonthlyMemoHandler(repository, clock);
    this.createCategory = new CreateCategoryHandler(repository, clock);
    this.updateCategory = new UpdateCategoryHandler(repository, clock);
    this.reorderCategories = new ReorderCategoriesHandler(repository, clock);
    this.renameAccount = new RenameAccountHandler(repository, clock);
    this.generateMonthlyReview = new GenerateMonthlyReviewHandler(review, clock);
  }

  execute(command: HouseholdCommand, context: Context): ResultAsync<void, HouseholdError> {
    switch (command.commandType) {
      case HouseholdCommandType.SaveDailyExpenses:
        return this.saveDailyExpenses.execute(command, context);
      case HouseholdCommandType.SaveCategoryExpenses:
        return this.saveCategoryExpenses.execute(command, context);
      case HouseholdCommandType.SaveMonthlyIncome:
        return this.saveMonthlyIncome.execute(command, context);
      case HouseholdCommandType.SaveAccountBalances:
        return this.saveAccountBalances.execute(command, context);
      case HouseholdCommandType.SaveMonthlyMemo:
        return this.saveMonthlyMemo.execute(command, context);
      case HouseholdCommandType.CreateCategory:
        return this.createCategory.execute(command, context);
      case HouseholdCommandType.UpdateCategory:
        return this.updateCategory.execute(command, context);
      case HouseholdCommandType.ReorderCategories:
        return this.reorderCategories.execute(command, context);
      case HouseholdCommandType.RenameAccount:
        return this.renameAccount.execute(command, context);
      case HouseholdCommandType.GenerateMonthlyReview:
        return this.generateMonthlyReview.execute(command, context);
      default:
        return errAsync(
          new UnknownHouseholdOperationError((command as HouseholdCommand).commandType),
        );
    }
  }
}
