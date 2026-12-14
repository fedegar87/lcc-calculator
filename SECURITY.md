# Security reports

Report suspected security problems privately to the [maintainer](https://www.eurac.edu/en/people/federico-garzia). Include the affected version, the expected behaviour and a minimal example using invented data. Omit session cookies, passwords, database URLs and project details. Avoid posting sensitive information in public issues.

The demonstration uses guest sessions. Use a separate database for development and tests. Generate a unique session secret per deployment. Treat the guest session cookie as the key to its projects. Public example data must remain read-only.
