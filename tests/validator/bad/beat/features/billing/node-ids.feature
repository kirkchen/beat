Feature: Node ID references
  As a maintainer
  I want broken test references reported
  So that tracing stays accurate

  @behavior
  # @covered-by: tests/test_gone.py::test_anything
  Scenario: Test file is missing
    Given a reference to a missing file

  @behavior
  # @covered-by: tests/test_billing.py::TestBilling::test_clamp
  Scenario: Only a longer function name exists
    Given a reference to a missing function

  @behavior
  # @covered-by: src/billing.py::next_date
  Scenario: Source file is referenced
    Given a reference to a source file

  @behavior
  # @covered-by: tests/test_billing.py::test_clamp_february
  Scenario: Annotation is missing
    Given a reference to a test without the annotation
