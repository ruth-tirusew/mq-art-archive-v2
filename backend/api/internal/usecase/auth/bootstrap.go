package auth

import (
	"context"
	"errors"
	"fmt"

	"github.com/mq/api/internal/domain/apperrors"
	"github.com/mq/api/internal/domain/identity"
	"github.com/mq/api/internal/port/outbound"
)

// BootstrapAdmin makes the account with this email an admin, but only while there is no admin
// at all: it is how a fresh database gets its first admin, after which admins manage roles from
// the admin app and this does nothing. The account must already exist with a verified email, so
// the address alone (from config) never hands out admin rights to whoever registers it first.
// It reports whether it promoted anyone.
func BootstrapAdmin(ctx context.Context, users outbound.UserRepository, email string) (bool, error) {
	admins, ok := users.(outbound.UserManagementRepository)
	if !ok {
		return false, apperrors.ErrNotImplemented
	}
	normalized, err := normalizeEmail(email)
	if err != nil {
		return false, err
	}
	count, err := admins.CountByRole(ctx, identity.RoleAdmin)
	if err != nil {
		return false, err
	}
	if count > 0 {
		return false, nil
	}
	user, err := users.GetByEmail(ctx, normalized)
	if errors.Is(err, apperrors.ErrNotFound) {
		return false, fmt.Errorf("%w: no account for %s yet; register and verify it first", apperrors.ErrNotFound, normalized)
	}
	if err != nil {
		return false, err
	}
	if user.EmailVerifiedAt == nil {
		return false, fmt.Errorf("%w: %s has not verified its email yet", apperrors.ErrForbidden, normalized)
	}
	if err := users.UpdateRole(ctx, user.ID, identity.RoleAdmin); err != nil {
		return false, err
	}
	return true, nil
}
