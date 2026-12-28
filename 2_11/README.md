# 2.11: Playwright test suite in a container

## 1. What

This is a Playwright test suite running in a container.

It tests the app from exercise 2.10 (frontend, backend, Redis, Postgres and nginx), through nginx at `http://localhost:8000`.

## 2. Why

With this setup I no longer need to install Node, Playwright or browsers on my machine.

The tests run the same way on every machine and in CI.

## 3. How to run

1. Clone the repository.
2. Start the app: in `2_03-10`, run `docker compose up -d`
3. Run the tests: in `2_11`, run `docker compose up --build`

Expected result: `10 passed`, and the container exits with code 0.

## 4. What I learned

I learned about `network_mode: host`: only the browser uses `localhost`; inside the app, nginx calls the backend by its service name.
