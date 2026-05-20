# 🍽️ Restaurant API

A production-ready REST API for restaurant management built with NestJS, PostgreSQL, and Drizzle ORM.

## Tech Stack

- **Framework**: NestJS
- **Database**: PostgreSQL (NeonDB)
- **ORM**: Drizzle ORM
- **Auth**: JWT + bcryptjs
- **Validation**: class-validator

## Features

- 🔐 JWT authentication for staff and customers
- 🍕 Menu management (categories + items)
- 🪑 Table management with status tracking
- 📋 Order lifecycle management with transactions
- 📅 Reservation system with conflict detection
- 📊 Business reports with advanced SQL queries

## Setup

1. Clone the repository
   git clone https://github.com/yourusername/restaurant-api

2. Install dependencies
   npm install

3. Set up environment variables
   cp .env.example .env

   # Fill in your NeonDB connection string and JWT secret

4. Push database schema
   npx drizzle-kit push

5. Start the server
   npm run start:dev

## Environment Variables

| Variable     | Description                               |
| ------------ | ----------------------------------------- |
| DATABASE_URL | NeonDB PostgreSQL connection string       |
| JWT_SECRET   | Secret key for JWT signing (min 16 chars) |
| PORT         | Server port (default: 3000)               |
| NODE_ENV     | Environment (development/production/test) |

## API Modules

| Module       | Base URL      | Description            |
| ------------ | ------------- | ---------------------- |
| Auth         | /auth         | Registration and login |
| Menu         | /menu         | Categories and items   |
| Tables       | /tables       | Table management       |
| Orders       | /orders       | Order lifecycle        |
| Reservations | /reservations | Table booking          |
| Reports      | /reports      | Business analytics     |
