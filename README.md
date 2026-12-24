# TripSphere — Travel Search, Hotel Inventory & Reservation Platform

Full-stack travel search, physical-room inventory locking, and reservation platform built for **Project 11 (15 Mandatory Assessments)**.

## Live Public Links
- **Live Web Application**: https://tripsphere-web-gamma.vercel.app
- **Search & Interactive Map**: https://tripsphere-web-gamma.vercel.app/search
- **FastAPI Travel Engine (Swagger Docs)**: https://tripsphere-engine.vercel.app/docs
- **GitHub Repository**: https://github.com/suhana2312/tripsphere

## Quick Start (Full Stack via Docker Compose)
```bash
cp .env.example .env
docker compose up --build
```
- **Web Frontend**: `http://localhost:3000`
- **Booking API & Swagger UI**: `http://localhost:4000/api/docs`
- **FastAPI Travel Engine**: `http://localhost:8000/docs`
- **Mailpit Email UI**: `http://localhost:8025`
- **Prometheus**: `http://localhost:9090`

## Demo Accounts (Synthetic Data)
Password for all demo accounts: `TripSphere!2026`
- Traveler: `traveler@tripsphere.local`
- Property Manager: `manager@tripsphere.local`
- Support Agent: `support@tripsphere.local`
- Platform Admin: `admin@tripsphere.local`

## Running Python Travel Engine Tests Locally
```bash
cd services/travel-engine
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
pytest -v
```

## Documentation & Deliverables
- Architecture & Mermaid Diagrams: [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- Requirements Traceability Matrix: [REQUIREMENTS_TRACEABILITY_MATRIX.md](docs/assessments/REQUIREMENTS_TRACEABILITY_MATRIX.md)
- Assessment Completion Tracker: [ASSESSMENT_TRACKER.md](docs/assessments/ASSESSMENT_TRACKER.md)
- OpenAPI Specification: [openapi.yaml](docs/api/openapi.yaml)
- Incident RCAs: [docs/incidents/](docs/incidents/)
