Feature: Several reference lines
  As a maintainer
  I want every reference line checked
  So that a broken one is not hidden by the last

  @behavior
  # @covered-by: tests/test_removed.py
  # @covered-by: tests/test_billing.py::test_removed
  # @covered-by: src/invoice.py
  # @covered-by: tests/test_unannotated.py
  # @covered-by: tests/test_billing.py::test_clamp_february
  Scenario: Only the last line is valid
    Given several reference lines

  # @covered-by: tests/test_billing.py::test_clamp_february
  @behavior
  # @covered-by: tests/test_billing.py
  Scenario: Only the first line is misplaced
    Given a reference line above the tag
