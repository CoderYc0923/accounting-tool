#!/bin/bash
mysql -u root -p"$MYSQL_ROOT_PASSWORD" accounting_tool <<'SQL'
SHOW INDEX FROM transactions WHERE Key_name = 'idx_transactions_user_deleted_date';
SQL
