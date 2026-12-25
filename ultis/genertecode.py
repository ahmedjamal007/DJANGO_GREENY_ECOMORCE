import secrets

CODE_LENGTH = 8


def generate_code(length=CODE_LENGTH):
    # secrets (not random) because this code is used to prove ownership of an email.
    numbers = '0123456789'
    return ''.join(secrets.choice(numbers) for _ in range(length))
