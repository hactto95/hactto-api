-- AlterTable
ALTER TABLE `user`
    ADD COLUMN `show_live_lounge` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `weekly_portfolio_item`
    ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;
