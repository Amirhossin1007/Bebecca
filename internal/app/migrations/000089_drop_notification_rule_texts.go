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
	hasRules, err := HasTable(ctx, tx, dialect, "notification_rules")
	if err != nil {
		return err
	}
	if hasRules {
		if _, err := tx.ExecContext(ctx, `DELETE FROM notification_rules WHERE rule_key = '_panel_lang'`); err != nil {
			return err
		}
		for _, col := range []string{"title", "body", "lang"} {
			if _, err := DropColumnIfExists(ctx, tx, dialect, "notification_rules", col); err != nil {
				return err
			}
		}
	}
	hasPush, err := HasTable(ctx, tx, dialect, "admin_push_subscriptions")
	if err != nil {
		return err
	}
	if hasPush {
		hasLang, err := HasColumn(ctx, tx, dialect, "admin_push_subscriptions", "lang")
		if err != nil {
			return err
		}
		if !hasLang {
			if err := addColumn(ctx, tx, dialect, "admin_push_subscriptions", "lang", "TEXT NOT NULL DEFAULT 'en'", "VARCHAR(16) NOT NULL DEFAULT 'en'"); err != nil {
				return err
			}
		}
	}
	return nil
}
