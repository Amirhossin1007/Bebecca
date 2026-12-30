//go:build cgo

package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	adminapp "github.com/rebeccapanel/rebecca/internal/app/admin"
)

func TestAdminSubscriptionInfoAndFormatRoutes(t *testing.T) {
	server, db := testUserReadServer(t)
	insertMasterAPIAdmin(t, db, 1, "owner", "pass123", adminapp.RoleFullAccess, adminapp.StatusActive)
	insertMasterAPIAdmin(t, db, 2, "seller", "pass123", adminapp.RoleStandard, adminapp.StatusActive)
	if _, err := db.Exec(`INSERT INTO users (
		id, username, admin_id, status, credential_key, used_traffic, created_at, data_limit, sub_updated_at, sub_last_user_agent
	) VALUES
		(21, 'expired_user', 1, 'expired', 'keyexp0001', 100, '2026-06-05 00:00:00', 1000, '2026-06-01 10:00:00', 'OldClient/1.0'),
		(22, 'other_owner', 2, 'active', 'keyoth0002', 50, '2026-06-05 00:00:01', 1000, NULL, NULL)`); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(`INSERT INTO user_subscription_access (user_id, updated_at, user_agent) VALUES (21, '2026-06-01 10:00:00', 'OldClient/1.0')`); err != nil {
		t.Fatal(err)
	}

	fullToken := adminBearerToken(t, server, "owner", "pass123")
	sellerToken := adminBearerToken(t, server, "seller", "pass123")

	rec := userReadRequest(t, server, http.MethodGet, "/api/user/expired_user/subscription/info", fullToken)
	if rec.Code != http.StatusOK {
		t.Fatalf("subscription info status = %d body=%s", rec.Code, rec.Body.String())
	}
	var info map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &info); err != nil {
		t.Fatalf("decode info: %v", err)
	}
	if _, ok := info["available_formats"].([]any); !ok {
		t.Fatalf("expected available_formats array, got %#v", info["available_formats"])
	}
	for _, key := range []string{"l2tp", "pptp", "ikev2", "anyconnect", "sstp", "gre"} {
		items, ok := info[key].([]any)
		if !ok || len(items) != 0 {
			t.Fatalf("expected empty array for %s, got %#v", key, info[key])
		}
	}

	recByID := userReadRequest(t, server, http.MethodGet, "/api/users/by-id/21/subscription/info", fullToken)
	if recByID.Code != http.StatusOK {
		t.Fatalf("subscription info by id status = %d body=%s", recByID.Code, recByID.Body.String())
	}

	recLinks := userReadRequest(t, server, http.MethodGet, "/api/user/expired_user/subscription/links", fullToken)
	if recLinks.Code != http.StatusOK {
		t.Fatalf("links format status = %d body=%s", recLinks.Code, recLinks.Body.String())
	}
	if ct := recLinks.Header().Get("Content-Type"); !strings.Contains(ct, "text/plain") {
		t.Fatalf("unexpected links content-type: %q", ct)
	}

	recOutline := userReadRequest(t, server, http.MethodGet, "/api/user/expired_user/subscription/outline", fullToken)
	if recOutline.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for outline without ss, got %d body=%s", recOutline.Code, recOutline.Body.String())
	}

	recUnknown := userReadRequest(t, server, http.MethodGet, "/api/user/expired_user/subscription/unknown_fmt", fullToken)
	if recUnknown.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for unknown format, got %d body=%s", recUnknown.Code, recUnknown.Body.String())
	}

	recForbidden := userReadRequest(t, server, http.MethodGet, "/api/user/expired_user/subscription/info", sellerToken)
	if recForbidden.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for unauthorized admin, got %d body=%s", recForbidden.Code, recForbidden.Body.String())
	}

	var storedUA string
	if err := db.QueryRow(`SELECT user_agent FROM user_subscription_access WHERE user_id = 21`).Scan(&storedUA); err != nil {
		t.Fatalf("query user_subscription_access: %v", err)
	}
	if storedUA != "OldClient/1.0" {
		t.Fatalf("expected read-only access to keep user_agent, got %q", storedUA)
	}
}
