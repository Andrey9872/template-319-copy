SELECT setval(
    pg_get_serial_sequence('users', 'id'),
    (SELECT MAX(id) FROM users),
    true
);

SELECT setval(
    pg_get_serial_sequence('accounts', 'id'),
    (SELECT MAX(id) FROM accounts),
    true
);

SELECT setval(
    pg_get_serial_sequence('transactions', 'id'),
    (SELECT MAX(id) FROM transactions),
    true
);