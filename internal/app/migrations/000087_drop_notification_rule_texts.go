package migrations

import (
	"context"
	"database/sql"

	"github.com/pressly/goose/v3"
)

func init() {
	goose.AddNamedMigrationContext("000087_drop_notification_rule_texts.go", up000087DropNotificationRuleTexts, emptyDown)
}

func up000087DropNotificationRuleTexts(ctx context.Context, tx *sql.Tx) error {
	dialect := NormalizeDialect(activeDialect())
	exists, err := HasTable(ctx, tx, dialect, "notification_rules")
	if err != nil {
		return err
	}
	if !exists {
		return nil
	}
	hasLang, err := HasColumn(ctx, tx, dialect, "notification_rules", "lang")
	if err != nil {
		return err
	}
	if !hasLang {
		if err := addColumn(ctx, tx, dialect, "notification_rules", "lang", "TEXT NOT NULL DEFAULT ''", "VARCHAR(16) NOT NULL DEFAULT ''"); err != nil {
			return err
		}
	}
	hasTitle, err := HasColumn(ctx, tx, dialect, "notification_rules", "title")
	if err != nil {
		return err
	}
	if hasTitle {
		if _, err := tx.ExecContext(ctx, `UPDATE notification_rules SET lang = title WHERE rule_key = '_panel_lang' AND (lang = '' OR lang IS NULL)`); err != nil {
			return err
		}
	}
	if _, err := DropColumnIfExists(ctx, tx, dialect, "notification_rules", "title"); err != nil {
		return err
	}
	if _, err := DropColumnIfExists(ctx, tx, dialect, "notification_rules", "body"); err != nil {
		return err
	}
	return nil
}
