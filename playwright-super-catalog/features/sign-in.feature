Feature: Sign in
  Users sign in to Super Catalog with their client certificate. There's no password to type.

  @smoke @SC-001
  Scenario: A user with a certificate is signed in and welcomed
    When the signed-out user opens Super Catalog
    Then the signed-out user is welcomed by name on the Dashboard
    And the signed-out user sees their name in the menu

  @smoke @SC-001
  Scenario: Signing out ends the session
    When the standard user signs out
    Then the standard user is told they're signed out

  @smoke @SC-001
  Scenario: A user who signed out can sign in again
    Given the standard user has signed out
    When the standard user signs in again
    Then the standard user is welcomed by name on the Dashboard
