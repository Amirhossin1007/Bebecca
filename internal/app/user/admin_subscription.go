package user

import (
	"context"
	"fmt"
	"net/url"
	"regexp"
	"strings"

	"github.com/rebeccapanel/rebecca/internal/app/jsonvalue"
)

var unsafeFilenameCharsRe = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

func stripRealityAdminParams(links []string) []string {
	if len(links) == 0 {
		return links
	}
	cleaned := make([]string, len(links))
	for i, raw := range links {
		parsed, err := url.Parse(strings.TrimSpace(raw))
		if err != nil {
			cleaned[i] = raw
			continue
		}
		query := parsed.Query()
		if !query.Has("spx") && !query.Has("pqv") {
			cleaned[i] = raw
			continue
		}
		query.Del("spx")
		query.Del("pqv")
		parsed.RawQuery = query.Encode()
		cleaned[i] = parsed.String()
	}
	return cleaned
}

func sanitizeAdminFilename(name string, ext string) string {
	clean := strings.Trim(unsafeFilenameCharsRe.ReplaceAllString(strings.TrimSpace(name), "_"), "._-")
	if clean == "" {
		clean = "subscription"
	}
	if ext != "" && !strings.HasSuffix(strings.ToLower(clean), strings.ToLower(ext)) {
		clean += ext
	}
	return clean
}

func normalizeAdminFormat(raw string) (string, bool) {
	value := strings.ToLower(strings.TrimSpace(raw))
	value = strings.ReplaceAll(value, "_", "-")
	switch value {
	case "links", "raw":
		return "links", true
	case "links-base64", "base64":
		return "links-base64", true
	case "v2ray":
		return "v2ray", true
	case "v2ray-json", "json":
		return "v2ray-json", true
	case "xray-json", "xray":
		return "xray-json", true
	case "sing-box", "singbox", "sing":
		return "sing-box", true
	case "clash":
		return "clash", true
	case "clash-meta", "clashmeta", "clash.meta", "mihomo":
		return "clash-meta", true
	case "outline":
		return "outline", true
	case "shadowrocket":
		return "shadowrocket", true
	case "openvpn", "ovpn":
		return "openvpn", true
	case "wireguard", "wg":
		return "wireguard", true
	case "amneziawg", "awg", "amnezia-wg":
		return "amneziawg", true
	default:
		return "", false
	}
}

func adminProfileBasePath(target UserTarget) string {
	if target.ID > 0 {
		return fmt.Sprintf("/api/users/by-id/%d/subscription/", target.ID)
	}
	return "/api/user/" + url.PathEscape(target.Username) + "/subscription/"
}

func (s Service) AdminSubscriptionInfo(ctx context.Context, target UserTarget, admin AdminContext, requestOrigin string) (map[string]any, error) {
	user, err := s.repo.userGet(ctx, UserGetRequest{
		Username:              target.Username,
		UserID:                target.ID,
		ResolveLegacyUsername: target.ID == 0,
		RequestOrigin:         requestOrigin,
		Admin:                 admin,
	}, false)
	if err != nil {
		return nil, err
	}
	if count, err := s.repo.UserOnlineCount(ctx, user.ID); err == nil {
		user.OnlineCount = count
	}

	ordinaryLinks, err := s.ConfigLinks(ctx, ConfigLinksRequest{UserID: user.ID, User: user.configUser, target: targetOrdinary})
	if err != nil {
		return nil, err
	}
	user.Links = ordinaryLinks.Links

	xrayLinks, err := s.ConfigLinks(ctx, ConfigLinksRequest{UserID: user.ID, User: user.configUser, target: targetXray})
	if err != nil {
		return nil, err
	}

	ovProfiles, err := s.OVProfiles(ctx, user.ID, "", true)
	if err != nil {
		return nil, err
	}
	if ovProfiles == nil {
		ovProfiles = []OVProfile{}
	}
	wgProfiles, err := s.WGProfiles(ctx, user.ID, "", true)
	if err != nil {
		return nil, err
	}
	if wgProfiles == nil {
		wgProfiles = []WGProfile{}
	}
	awgProfiles, err := s.AWGProfiles(ctx, user.ID, "", true)
	if err != nil {
		return nil, err
	}
	if awgProfiles == nil {
		awgProfiles = []WGProfile{}
	}

	basePath := adminProfileBasePath(target)
	origin := strings.TrimRight(strings.TrimSpace(requestOrigin), "/")
	buildDownloadURL := func(format, hostTag string) string {
		u := origin + basePath + format
		if strings.TrimSpace(hostTag) != "" {
			u += "?host=" + url.QueryEscape(hostTag)
		}
		return u
	}

	ovLinks := make([]string, 0, len(ovProfiles))
	for i := range ovProfiles {
		dl := buildDownloadURL("openvpn", ovProfiles[i].HostTag)
		ovProfiles[i].DownloadURL = dl
		ovLinks = append(ovLinks, dl)
	}
	wgDownloads := make([]string, 0, len(wgProfiles))
	wgLinks := make([]string, 0, len(wgProfiles))
	for i := range wgProfiles {
		dl := buildDownloadURL("wireguard", wgProfiles[i].HostTag)
		wgProfiles[i].DownloadURL = dl
		wgDownloads = append(wgDownloads, dl)
		if strings.TrimSpace(wgProfiles[i].Link) != "" {
			wgLinks = append(wgLinks, wgProfiles[i].Link)
		}
	}
	awgDownloads := make([]string, 0, len(awgProfiles))
	for i := range awgProfiles {
		dl := buildDownloadURL("amneziawg", awgProfiles[i].HostTag)
		awgProfiles[i].DownloadURL = dl
		awgDownloads = append(awgDownloads, dl)
	}

	l2tpItems, err := s.L2TPInfos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}
	pptpItems, err := s.PPTPInfos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}
	ikev2Items, err := s.IKEv2Infos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}
	anyConnectItems, err := s.AnyConnectInfos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}
	sstpItems, err := s.SSTPInfos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}
	greItems, err := s.GREInfos(ctx, user, user.SubscriptionURL)
	if err != nil {
		return nil, err
	}

	connectable := ordinaryLinks.forClient(false)
	xrayConnectable := xrayLinks.forClient(true)
	hasOrdinary := len(connectable.Links) > 0
	hasXray := len(xrayConnectable.Links) > 0
	hasFinalMaskAll := hasOrdinary && configLinksHaveUnrepresentedFinalMask(connectable, "")
	hasOutline := false
	if hasOrdinary && !configLinksHaveUnrepresentedFinalMask(connectable, "ss") {
		for _, link := range connectable.Links {
			if !strings.HasPrefix(strings.ToLower(strings.TrimSpace(link)), "ss://") {
				continue
			}
			parsed, parseErr := parseSubscriptionShareURL(link)
			if parseErr == nil && !shadowsocksHasNativeStreamSettings(parsed) {
				hasOutline = true
				break
			}
		}
	}

	available := make([]string, 0, 14)
	if hasOrdinary {
		available = append(available, "links", "links-base64", "v2ray", "shadowrocket")
	}
	if hasXray {
		available = append(available, "v2ray-json", "xray-json")
	}
	if hasOrdinary && !hasFinalMaskAll {
		available = append(available, "sing-box", "clash", "clash-meta")
	}
	if hasOutline {
		available = append(available, "outline")
	}
	if len(ovProfiles) > 0 {
		available = append(available, "openvpn")
	}
	if len(wgProfiles) > 0 {
		available = append(available, "wireguard")
	}
	if len(awgProfiles) > 0 {
		available = append(available, "amneziawg")
	}

	return map[string]any{
		"user":              user,
		"available_formats": available,
		"openvpn": map[string]any{
			"downloads": ovLinks,
			"profiles":  ovProfiles,
		},
		"wireguard": map[string]any{
			"downloads": wgDownloads,
			"links":     wgLinks,
			"profiles":  wgProfiles,
		},
		"amneziawg": map[string]any{
			"downloads": awgDownloads,
			"profiles":  awgProfiles,
		},
		"l2tp":       l2tpItems,
		"pptp":       pptpItems,
		"ikev2":      ikev2Items,
		"anyconnect": anyConnectItems,
		"sstp":       sstpItems,
		"gre":        greItems,
	}, nil
}

func (s Service) AdminSubscriptionFormat(ctx context.Context, target UserTarget, admin AdminContext, requestOrigin, rawFormat, hostTag string) (SubscriptionHTTPResponse, error) {
	format, ok := normalizeAdminFormat(rawFormat)
	if !ok {
		return SubscriptionHTTPResponse{}, clientError(404, "Unsupported format")
	}
	user, err := s.repo.userGet(ctx, UserGetRequest{
		Username:              target.Username,
		UserID:                target.ID,
		ResolveLegacyUsername: target.ID == 0,
		RequestOrigin:         requestOrigin,
		Admin:                 admin,
	}, false)
	if err != nil {
		return SubscriptionHTTPResponse{}, err
	}
	req := SubscriptionRenderRequest{
		Username:   user.Username,
		ClientType: format,
		HostTag:    strings.TrimSpace(hostTag),
		ReadOnly:   true,
	}

	switch format {
	case "openvpn":
		return s.generateOVProfile(ctx, user, req)
	case "wireguard":
		return s.generateWGProfile(ctx, user, req)
	case "amneziawg":
		return s.generateAWGProfile(ctx, user, req)
	case "links":
		links, err := s.ConfigLinks(ctx, ConfigLinksRequest{UserID: user.ID, User: user.configUser, target: targetOrdinary})
		if err != nil {
			return SubscriptionHTTPResponse{}, err
		}
		connectable := links.forClient(false)
		body := strings.Join(connectable.Links, "\n")
		filename := sanitizeAdminFilename(user.Username+"-links", ".txt")
		return SubscriptionHTTPResponse{
			Status:    200,
			MediaType: "text/plain; charset=utf-8",
			Headers:   map[string]string{"Content-Disposition": `attachment; filename="` + filename + `"`},
			Body:      []byte(body),
		}, nil
	case "links-base64":
		cfg := subscriptionClientConfigs["v2ray"]
		cfg.Base64 = true
		settings := s.effectiveSettings(ctx, user.AdminID, user.ServiceID)
		cfg.warningSettings = SubscriptionSettings{}
		cfg.FlatJSON = jsonvalue.FirstNonEmpty(cfg.JSONFormat, settings.XrayJSONFormat) != xrayJSONFormatLegacy
		body, err := s.generateSubscriptionConfig(ctx, user, cfg, "")
		if err != nil {
			return SubscriptionHTTPResponse{}, err
		}
		filename := sanitizeAdminFilename(user.Username+"-base64", ".txt")
		return SubscriptionHTTPResponse{
			Status:    200,
			MediaType: "text/plain; charset=utf-8",
			Headers:   map[string]string{"Content-Disposition": `attachment; filename="` + filename + `"`},
			Body:      []byte(body),
		}, nil
	}

	cfg, exists := subscriptionClientConfigs[format]
	if !exists {
		return SubscriptionHTTPResponse{}, clientError(404, "Unsupported format")
	}
	settings := s.effectiveSettings(ctx, user.AdminID, user.ServiceID)
	cfg.warningSettings = SubscriptionSettings{}
	cfg.FlatJSON = jsonvalue.FirstNonEmpty(cfg.JSONFormat, settings.XrayJSONFormat) != xrayJSONFormatLegacy

	if format == "outline" {
		links, err := s.ConfigLinks(ctx, ConfigLinksRequest{UserID: user.ID, User: user.configUser, target: targetOrdinary})
		if err != nil {
			return SubscriptionHTTPResponse{}, err
		}
		connectable := links.forClient(false)
		if configLinksHaveUnrepresentedFinalMask(connectable, "ss") {
			return SubscriptionHTTPResponse{}, clientError(404, "Outline format is not available for this user")
		}
		hasSS := false
		for _, link := range connectable.Links {
			if strings.HasPrefix(strings.ToLower(strings.TrimSpace(link)), "ss://") {
				parsed, parseErr := parseSubscriptionShareURL(link)
				if parseErr == nil && !shadowsocksHasNativeStreamSettings(parsed) {
					hasSS = true
					break
				}
			}
		}
		if !hasSS {
			return SubscriptionHTTPResponse{}, clientError(404, "Outline format is not available for this user")
		}
	}

	if format == "clash" || format == "clash-meta" {
		links, err := s.ConfigLinks(ctx, ConfigLinksRequest{UserID: user.ID, User: user.configUser, target: targetOrdinary})
		if err != nil {
			return SubscriptionHTTPResponse{}, err
		}
		connectable := links.forClient(false)
		if configLinksHaveUnrepresentedFinalMask(connectable, "") {
			return SubscriptionHTTPResponse{}, clientError(400, "Clash format is not available for this user")
		}
		cleanedLinks := stripRealityAdminParams(connectable.Links)
		body, err := renderClashSubscription(
			user.Username,
			withGeckoPacketSizes(cleanedLinks, connectable.Metadata),
			format == "clash-meta",
			connectable.hasGroups,
		)
		if err != nil {
			return SubscriptionHTTPResponse{}, clientError(400, err.Error())
		}
		filename := sanitizeAdminFilename(user.Username+"-"+format, ".yaml")
		return SubscriptionHTTPResponse{
			Status:    200,
			MediaType: "text/yaml; charset=utf-8",
			Headers:   map[string]string{"Content-Disposition": `attachment; filename="` + filename + `"`},
			Body:      []byte(body),
		}, nil
	}

	body, err := s.generateSubscriptionConfig(ctx, user, cfg, "")
	if err != nil {
		return SubscriptionHTTPResponse{}, clientError(400, err.Error())
	}

	ext := ".txt"
	media := cfg.Media
	switch cfg.Media {
	case "application/json":
		ext = ".json"
		media = "application/json; charset=utf-8"
	case "text/yaml":
		ext = ".yaml"
		media = "text/yaml; charset=utf-8"
	case "text/plain":
		media = "text/plain; charset=utf-8"
	}
	filename := sanitizeAdminFilename(user.Username+"-"+format, ext)
	return SubscriptionHTTPResponse{
		Status:    200,
		MediaType: media,
		Headers:   map[string]string{"Content-Disposition": `attachment; filename="` + filename + `"`},
		Body:      []byte(body),
	}, nil
}
