Feature: Sign in

  @smoke @SC-001
  Scenario: SC-001 Sign in and sign out
    When the signed-out user opens Super Catalog
    Then the signed-out user sees that the Dashboard opens and says "Welcome, <name>." with the user's name
    And the signed-out user sees that the user's name is shown at the top right
    When the signed-out user opens the user menu and selects Sign out
    Then the signed-out user sees that the page says "You're signed out"
    When the signed-out user selects Sign in again
    Then the signed-out user sees that the Dashboard opens and says "Welcome, <name>." with the user's name
