from sqlalchemy import DateTime, ForeignKey, JSON, String
from sqlalchemy.orm import mapped_column, relationship
from app.core.database import Base, new_id, utcnow


class ChangeHistory(Base):
    __tablename__ = "change_history"

    id = mapped_column(String, primary_key=True, default=new_id)

    hosted_zone_id = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False, index=True)

    user_id = mapped_column(ForeignKey("users.id"), nullable=False)

    resource_type = mapped_column(String, nullable=False)

    resource_id = mapped_column(String, nullable=False)

    action = mapped_column(String, nullable=False)

    previous_state = mapped_column(JSON(none_as_null=True), nullable=True)

    new_state = mapped_column(JSON(none_as_null=True), nullable=True)

    status = mapped_column(String, default="INSYNC")

    created_at = mapped_column(DateTime, default=utcnow, nullable=False)

    hosted_zone = relationship("HostedZone", back_populates="changes")

    user = relationship("User", back_populates="changes")
