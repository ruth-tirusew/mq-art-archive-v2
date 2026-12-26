package auth_test

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/mq/api/internal/domain/apperrors"
	"github.com/mq/api/internal/domain/identity"
	"github.com/mq/api/internal/testutil/assist"
	authuc "github.com/mq/api/internal/usecase/auth"
)

func bootstrapUsers(users ...identity.User) *stubUserRepo {
	repo := &stubUserRepo{byID: map[uuid.UUID]identity.User{}, byEmail: map[string]identity.User{}}
	for _, u := range users {
		repo.byID[u.ID] = u
		repo.byEmail[u.Email] = u
	}
	return repo
}

func TestBootstrapAdmin_promotesAVerifiedAccountWhenThereIsNoAdmin(t *testing.T) {
	verified := time.Now()
	user := identity.User{ID: uuid.New(), Email: "owner@example.com", Role: identity.RolePublic, EmailVerifiedAt: &verified}
	repo := bootstrapUsers(user)

	promoted, err := authuc.BootstrapAdmin(t.Context(), repo, "  Owner@Example.com ")
	assist.NoError(t, err)
	assist.Equal(t, true, promoted)
	assist.Equal(t, identity.RoleAdmin, repo.byID[user.ID].Role)
}

func TestBootstrapAdmin_doesNothingOnceAnAdminExists(t *testing.T) {
	verified := time.Now()
	admin := identity.User{ID: uuid.New(), Email: "admin@example.com", Role: identity.RoleAdmin}
	user := identity.User{ID: uuid.New(), Email: "owner@example.com", Role: identity.RolePublic, EmailVerifiedAt: &verified}
	repo := bootstrapUsers(admin, user)

	promoted, err := authuc.BootstrapAdmin(t.Context(), repo, user.Email)
	assist.NoError(t, err)
	assist.Equal(t, false, promoted)
	assist.Equal(t, identity.RolePublic, repo.byID[user.ID].Role)
}

func TestBootstrapAdmin_refusesAnUnverifiedOrMissingAccount(t *testing.T) {
	user := identity.User{ID: uuid.New(), Email: "owner@example.com", Role: identity.RolePublic}
	repo := bootstrapUsers(user)

	_, err := authuc.BootstrapAdmin(t.Context(), repo, user.Email)
	assist.ErrorIs(t, err, apperrors.ErrForbidden)
	assist.Equal(t, identity.RolePublic, repo.byID[user.ID].Role)

	_, err = authuc.BootstrapAdmin(t.Context(), repo, "nobody@example.com")
	assist.ErrorIs(t, err, apperrors.ErrNotFound)
}
