# language: en
Feature: Refunds
  As a support agent
  I want refunds limited to the paid amount
  So that nobody is refunded twice

  @behavior @happy-path
  # @covered-by: tests/test_refund.py::test_full_refund
  Scenario: Full refund returns the paid amount
    Given a paid order
    When the agent refunds it in full
    Then the paid amount is returned

  @behavior @error-handling
  # @covered-by: tests/test_refund.py::TestLimits::test_second_refund, tests/test_refund.py
  # @covered-by: tests/test_refund.py::test_full_refund
  Scenario: Second refund is rejected
    Given an order that was refunded in full
    When the agent refunds it again
    Then the refund is rejected
