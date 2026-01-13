// controllers/users.controllers.js
import { pool } from '../db.js';
import bcrypt from 'bcrypt';
import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import jwt from "jsonwebtoken";
import nodemailer from 'nodemailer';
import crypto from 'crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Obtener todos los países
export const verPais = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM "Pais"');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener países:', error);
    res.status(500).json({ error: 'Error al obtener países' });
  }
};

// Obtener estados por país (id por query param)
export const estadosPais = async (req, res) => {
  const { idPais } = req.query;

  try {
    const query = `SELECT e.* FROM "Estado" e JOIN "Pais" p ON e.id_pais = p.id_pais WHERE p.id_pais = $1`;
    const result = await pool.query(query, [idPais]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener estados:', error);
    res.status(500).json({ error: 'Error al obtener estados' });
  }
};

// Obtener municipios por estado
export const verMunicipios = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM "Municipio" WHERE id_estado = $1', [req.params.idEstado]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener municipios:', error);
    res.status(500).json({ error: 'Error al obtener municipios' });
  }
};

// Obtener parroquias por municipio
export const verParroquias = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM "Parroquia" WHERE id_municipio = $1', [req.params.idMunicipio]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener parroquias:', error);
    res.status(500).json({ error: 'Error al obtener parroquias' });
  }
};

// Obtener nacionalidades
export const verNacionalidades = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM "nacionalidad"');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener nacionalidades:', error);
    res.status(500).json({ error: 'Error al obtener nacionalidades' });
  }
};

// Registrar estudiante (solo campos básicos)
export const registrarEstudiante = async (req, res) => {
  try {
    const {
      fk_documento, // tipo de documento
      cedula,
      nombres,
      apellidos,
      nacionalidad,
      sexo,
      fecha_nacimiento,
      lugar_nacimiento
    } = req.body;

    const query = `
      INSERT INTO "Estudiante" (
        fk_documento, cedula, nombres, apellidos, nacionalidad, sexo, fecha_nacimiento, lugar_nacimiento
      ) VALUES (
        $1, $2, UPPER($3), UPPER($4), $5, $6, $7, UPPER($8)
      )
    `;

    await pool.query(query, [
      fk_documento,
      cedula,
      nombres,
      apellidos,
      nacionalidad,
      sexo,
      fecha_nacimiento,
      lugar_nacimiento
    ]);

    res.status(201).json({ message: 'Estudiante registrado correctamente' });
  } catch (error) {
    console.error('Error al registrar estudiante:', error);
    res.status(500).json({ error: 'Error al registrar estudiante' });
  }
};


// Listar tipos de documento
export const listarTiposDocumento = async (req, res) => {
  try {
    const result = await pool.query('SELECT id_documento, nombre FROM "tipo_documento" ORDER BY id_documento ASC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener tipos de documento:', error);
    res.status(500).json({ error: 'Error al obtener tipos de documento' });
  }
};




// Crear usuario
export const createUser = async (req, res) => {
  try {
    const { nombre, apellido, email, contraseña, rol } = req.body;

    if (!nombre || !apellido || !email || !contraseña) {
      return res.status(400).json({ message: "Faltan datos obligatorios." });
    }

    // Por defecto, rol = 'usuario'
    const rolFinal = rol || 'usuario';
    const saltRounds = 10;
    const hash = await bcrypt.hash(contraseña, saltRounds);

    // Verificar si ya existe el email
    const existe = await pool.query('SELECT 1 FROM "Usuario" WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      return res.status(409).json({ message: "El usuario ya existe." });
    }

    const result = await pool.query(
      'INSERT INTO "Usuario" (nombre, apellido, email, rol, contraseña) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [nombre, apellido, email, rolFinal, hash]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al crear el usuario." });
  }
};
// Validar usuario (login)
export const validarUsuario = async (req, res) => {
  try {
    const { email, contraseña } = req.body;

    const result = await pool.query('SELECT * FROM "Usuario" WHERE LOWER(email) = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      return res.status(404).json({ mensaje: "Usuario no encontrado" });
    }

    const usuarioDB = result.rows[0];
    const passwordCorrecta = await bcrypt.compare(contraseña, usuarioDB.contraseña);
    if (!passwordCorrecta) {
      return res.status(401).json({ mensaje: "Contraseña incorrecta" });
    }

    // Generar token JWT con id_usuario y rol
    const token = jwt.sign(
      { id_usuario: usuarioDB.id_usuario, rol: usuarioDB.rol },
      "secreto",
      { expiresIn: "2h" }
    );

    res.json({
      mensaje: "Inicio de sesión exitoso",
      usuario: usuarioDB.email,
      rol: usuarioDB.rol,
      id_usuario: usuarioDB.id_usuario, // <-- AGREGA ESTA LÍNEA
      token
    });
  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// Listar estudiantes y cursos disponibles
export const listarEstudiantesYCursos = async (req, res) => {
  try {
    // Usuarios con rol estudiante
    const estudiantes = await pool.query('SELECT id_usuario, nombre, apellido, email FROM "Usuario" WHERE rol = $1', ['alumno']);
    // Cursos disponibles
    const cursos = await pool.query('SELECT id_curso, nombre_curso, descripcion FROM "Curso"');
    res.json({
      estudiantes: estudiantes.rows,
      cursos: cursos.rows
    });
  } catch (error) {
    console.error('Error al listar estudiantes y cursos:', error);
    res.status(500).json({ mensaje: 'Error al obtener estudiantes y cursos' });
  }
};

// Inscribir estudiante en un curso
export const inscribirEstudiante = async (req, res) => {
  try {
    const { id_usuario, id_curso } = req.body;
    if (!id_usuario || !id_curso) {
      return res.status(400).json({ mensaje: 'Faltan datos obligatorios' });
    }
    // Verificar si ya está inscrito
    const existe = await pool.query(
      'SELECT 1 FROM "Inscripcion" WHERE id_usuario = $1 AND id_curso = $2',
      [id_usuario, id_curso]
    );
    if (existe.rows.length > 0) {
      return res.status(409).json({ mensaje: 'El estudiante ya está inscrito en este curso' });
    }
    // Insertar inscripción
    await pool.query(
      'INSERT INTO "Inscripcion" (id_usuario, id_curso, fecha_inscripcion) VALUES ($1, $2, CURRENT_DATE)',
      [id_usuario, id_curso]
    );
    res.json({ mensaje: 'Estudiante inscrito correctamente' });
  } catch (error) {
    console.error('Error al inscribir estudiante:', error);
    res.status(500).json({ mensaje: 'Error al inscribir estudiante' });
  }
};




// Crear curso
export const crearCurso = async (req, res) => {
  try {
    const { nombre_curso, descripcion } = req.body;
    const result = await pool.query(
      'INSERT INTO "Curso" (nombre_curso, descripcion) VALUES ($1, $2) RETURNING *',
      [nombre_curso, descripcion]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear curso:', error);
    res.status(500).json({ mensaje: 'Error al crear curso' });
  }
};

// Listar cursos
export const listarCursos = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM "Curso" ORDER BY id_curso DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar cursos:', error);
    res.status(500).json({ mensaje: 'Error al listar cursos' });
  }
};


// Editar curso
export const editarCurso = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_curso, descripcion } = req.body;
    await pool.query(
      'UPDATE "Curso" SET nombre_curso = $1, descripcion = $2 WHERE id_curso = $3',
      [nombre_curso, descripcion, id]
    );
    res.json({ mensaje: 'Curso actualizado correctamente' });
  } catch (error) {
    console.error('Error al editar curso:', error);
    res.status(500).json({ mensaje: 'Error al editar curso' });
  }
};

// Eliminar curso
export const eliminarCurso = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM "Curso" WHERE id_curso = $1', [id]);
    res.json({ mensaje: 'Curso eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar curso:', error);
    res.status(500).json({ mensaje: 'Error al eliminar curso' });
  }
};

export const crearModulo = async (req, res) => {
  try {
    const { id_curso, nombre_modulo, descripcion } = req.body;
    const result = await pool.query(
      'INSERT INTO "Modulo" (id_curso, nombre_modulo, descripcion) VALUES ($1, $2, $3) RETURNING *',
      [id_curso, nombre_modulo, descripcion]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear módulo:', error);
    res.status(500).json({ mensaje: 'Error al crear módulo' });
  }
};

export const listarModulos = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.*, c.nombre_curso 
       FROM "Modulo" m 
       JOIN "Curso" c ON m.id_curso = c.id_curso 
       ORDER BY m.id_modulo DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar módulos:', error);
    res.status(500).json({ mensaje: 'Error al listar módulos' });
  }
};
// Editar módulo
export const editarModulo = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_curso, nombre_modulo, descripcion } = req.body;
    await pool.query(
      'UPDATE "Modulo" SET id_curso = $1, nombre_modulo = $2, descripcion = $3 WHERE id_modulo = $4',
      [id_curso, nombre_modulo, descripcion, id]
    );
    res.json({ mensaje: 'Módulo actualizado correctamente' });
  } catch (error) {
    console.error('Error al editar módulo:', error);
    res.status(500).json({ mensaje: 'Error al editar módulo' });
  }
};

// Eliminar módulo
// backend: eliminarModulo
export const eliminarModulo = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM "Modulo" WHERE id_modulo = $1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ mensaje: 'No se encontró el módulo a eliminar' });
    }
    res.json({ mensaje: 'Módulo eliminado correctamente' });
  } catch (error) {
    if (error.code === '23503') { // Violación de clave foránea
      res.status(400).json({ mensaje: 'No se puede eliminar el módulo porque tiene lecciones, recursos o ejercicios asociados.' });
    } else {
      console.error('Error al eliminar módulo:', error);
      res.status(500).json({ mensaje: 'Error al eliminar módulo' });
    }
  }
};




// Crear lección
export const crearLeccion = async (req, res) => {
  try {
    const { id_modulo, nombre_leccion, descripcion } = req.body;
    const result = await pool.query(
      'INSERT INTO "Leccion" (id_modulo, nombre_leccion, descripcion) VALUES ($1, $2, $3) RETURNING *',
      [id_modulo, nombre_leccion, descripcion]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear lección:', error);
    res.status(500).json({ mensaje: 'Error al crear lección' });
  }
};

// Listar lecciones
export const listarLecciones = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, m.nombre_modulo FROM "Leccion" l JOIN "Modulo" m ON l.id_modulo = m.id_modulo ORDER BY l.id_leccion DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar lecciones:', error);
    res.status(500).json({ mensaje: 'Error al listar lecciones' });
  }
};

// Crear recurso
export const crearRecurso = async (req, res) => {
  try {
    const { id_leccion, tipo_recurso, url, descripcion } = req.body;
    const result = await pool.query(
      'INSERT INTO "Recurso" (id_leccion, tipo_recurso, url, descripcion) VALUES ($1, $2, $3, $4) RETURNING *',
      [id_leccion, tipo_recurso, url, descripcion]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear recurso:', error);
    res.status(500).json({ mensaje: 'Error al crear recurso' });
  }
};

// Listar recursos
export const listarRecursos = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, l.nombre_leccion FROM "Recurso" r JOIN "Leccion" l ON r.id_leccion = l.id_leccion ORDER BY r.id_recurso DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar recursos:', error);
    res.status(500).json({ mensaje: 'Error al listar recursos' });
  }
};

// Crear ejercicio
export const crearEjercicio = async (req, res) => {
  try {
    const { id_leccion, tipo_ejercicio, enunciado, dificultad, respuesta_correcta } = req.body;
    const result = await pool.query(
      'INSERT INTO "Ejercicio" (id_leccion, tipo_ejercicio, enunciado, dificultad, respuesta_correcta) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [id_leccion, tipo_ejercicio, enunciado, dificultad, respuesta_correcta]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear ejercicio:', error);
    res.status(500).json({ mensaje: 'Error al crear ejercicio' });
  }
};

// Listar ejercicios
export const listarEjercicios = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT e.*, l.nombre_leccion FROM "Ejercicio" e JOIN "Leccion" l ON e.id_leccion = l.id_leccion ORDER BY e.id_ejercicio DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar ejercicios:', error);
    res.status(500).json({ mensaje: 'Error al listar ejercicios' });
  }
};

// Registrar resultado de ejercicio (cuando el estudiante responde)
export const registrarResultadoEjercicio = async (req, res) => {
  try {
    const { id_usuario, id_ejercicio, respuesta_usuario, puntaje } = req.body;
    const result = await pool.query(
      'INSERT INTO "Resultado_Ejercicio" (id_usuario, id_ejercicio, fecha_realizacion, respuesta_usuario, puntaje) VALUES ($1, $2, CURRENT_DATE, $3, $4) RETURNING *',
      [id_usuario, id_ejercicio, respuesta_usuario, puntaje]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al registrar resultado:', error);
    res.status(500).json({ mensaje: 'Error al registrar resultado' });
  }
};

// Listar resultados de ejercicios
export const listarResultadosEjercicio = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, e.enunciado, u.nombre AS nombre_usuario, u.apellido AS apellido_usuario
       FROM "Resultado_Ejercicio" r
       JOIN "Ejercicio" e ON r.id_ejercicio = e.id_ejercicio
       JOIN "Usuario" u ON r.id_usuario = u.id_usuario
       ORDER BY r.id_resultado DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar resultados:', error);
    res.status(500).json({ mensaje: 'Error al listar resultados' });
  }
};
// Listar ejercicios solo para el estudiante inscrito
export const listarEjerciciosPorEstudiante = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const result = await pool.query(
      `SELECT e.*, l.nombre_leccion
       FROM "Inscripcion" i
       JOIN "Curso" c ON i.id_curso = c.id_curso
       JOIN "Modulo" m ON m.id_curso = c.id_curso
       JOIN "Leccion" l ON l.id_modulo = m.id_modulo
       JOIN "Ejercicio" e ON e.id_leccion = l.id_leccion
       WHERE i.id_usuario = $1
       ORDER BY e.id_ejercicio DESC`,
      [id_usuario]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar ejercicios por estudiante:', error);
    res.status(500).json({ mensaje: 'Error al listar ejercicios' });
  }
};
export const responderEjercicio = async (req, res) => {
  try {
    const { id_usuario, id_ejercicio, respuesta_usuario } = req.body;

    // Verifica que el ejercicio corresponde al estudiante (está inscrito en el curso)
    const validacion = await pool.query(
      `SELECT 1
       FROM "Inscripcion" i
       JOIN "Curso" c ON i.id_curso = c.id_curso
       JOIN "Modulo" m ON m.id_curso = c.id_curso
       JOIN "Leccion" l ON l.id_modulo = m.id_modulo
       JOIN "Ejercicio" e ON e.id_leccion = l.id_leccion
       WHERE i.id_usuario = $1 AND e.id_ejercicio = $2`,
      [id_usuario, id_ejercicio]
    );
    if (validacion.rows.length === 0) {
      return res.status(403).json({ mensaje: "No tienes acceso a este ejercicio" });
    }

    // Verifica si ya respondió este ejercicio
    const yaRespondido = await pool.query(
      `SELECT 1 FROM "Resultado_Ejercicio" WHERE id_usuario = $1 AND id_ejercicio = $2`,
      [id_usuario, id_ejercicio]
    );
    if (yaRespondido.rows.length > 0) {
      return res.status(409).json({ mensaje: "Ya respondiste este ejercicio" });
    }

    // Obtiene la respuesta correcta
    const ejercicio = await pool.query(
      `SELECT respuesta_correcta FROM "Ejercicio" WHERE id_ejercicio = $1`,
      [id_ejercicio]
    );
    if (ejercicio.rows.length === 0) {
      return res.status(404).json({ mensaje: "Ejercicio no encontrado" });
    }
    const respuestaCorrecta = ejercicio.rows[0].respuesta_correcta?.trim().toLowerCase();
    const respuestaAlumno = respuesta_usuario?.trim().toLowerCase();

    // Calcula el puntaje (100 si es igual, 0 si no)
    const puntaje = respuestaAlumno === respuestaCorrecta ? 100 : 0;

    // Registra la respuesta
    const result = await pool.query(
      `INSERT INTO "Resultado_Ejercicio" (id_usuario, id_ejercicio, fecha_realizacion, respuesta_usuario, puntaje)
       VALUES ($1, $2, CURRENT_DATE, $3, $4) RETURNING *`,
      [id_usuario, id_ejercicio, respuesta_usuario, puntaje]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al responder ejercicio:', error);
    res.status(500).json({ mensaje: 'Error al responder ejercicio' });
  }
};

export const dashboardEstudiante = async (req, res) => {
  try {
    const { id_usuario } = req.params;

    // Verificar que el usuario existe y es alumno
    const userResult = await pool.query(
      'SELECT rol FROM "Usuario" WHERE id_usuario = $1',
      [id_usuario]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    if (userResult.rows[0].rol !== 'alumno') {
      return res.status(403).json({ mensaje: 'Acceso solo para alumnos' });
    }

    // 1. Obtener todos los ejercicios asignados al estudiante (por inscripción)
    const ejerciciosResult = await pool.query(
      `SELECT 
          e.id_ejercicio, 
          e.enunciado, 
          l.id_leccion, 
          l.nombre_leccion, 
          c.id_curso, 
          c.nombre_curso
       FROM "Inscripcion" i
       JOIN "Curso" c ON i.id_curso = c.id_curso
       JOIN "Modulo" m ON m.id_curso = c.id_curso
       JOIN "Leccion" l ON l.id_modulo = m.id_modulo
       JOIN "Ejercicio" e ON e.id_leccion = l.id_leccion
       WHERE i.id_usuario = $1
       ORDER BY e.id_ejercicio DESC`,
      [id_usuario]
    );

    // 2. Obtener los ejercicios que el estudiante ya realizó
    const realizadosResult = await pool.query(
      `SELECT id_ejercicio FROM "Resultado_Ejercicio" WHERE id_usuario = $1`,
      [id_usuario]
    );
    const realizados = realizadosResult.rows.map(r => Number(r.id_ejercicio));

    // 3. Armar la respuesta con estado
    const ejercicios = ejerciciosResult.rows.map(ej => ({
      ...ej,
      realizado: realizados.includes(Number(ej.id_ejercicio))
    }));

    // 4. Calcular progreso
    const total = ejercicios.length;
    const completados = ejercicios.filter(e => e.realizado).length;
    const progreso = total > 0 ? Math.round((completados / total) * 100) : 0;

    res.json({ ejercicios, progreso, total, completados });
  } catch (error) {
    console.error('Error en dashboardEstudiante:', error);
    res.status(500).json({ mensaje: 'Error al obtener dashboard del estudiante' });
  }
};



export const crearEvaluacion = async (req, res) => {
  try {
    const { id_modulo, nombre_evaluacion, descripcion } = req.body;
    const result = await pool.query(
      'INSERT INTO "Evaluacion" (id_modulo, nombre_evaluacion, descripcion) VALUES ($1, $2, $3) RETURNING *',
      [id_modulo, nombre_evaluacion, descripcion]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al crear evaluación:', error);
    res.status(500).json({ mensaje: 'Error al crear evaluación' });
  }
};

export const listarEvaluacionesPorModulo = async (req, res) => {
  try {
    const { id_modulo } = req.params;
    const result = await pool.query(
      'SELECT * FROM "Evaluacion" WHERE id_modulo = $1',
      [id_modulo]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar evaluaciones:', error);
    res.status(500).json({ mensaje: 'Error al listar evaluaciones' });
  }
};

export const listarEstudiantesPorCurso = async (req, res) => {
  try {
    const { id_curso } = req.params;
    const result = await pool.query(
      `SELECT u.id_usuario, u.nombre, u.apellido, u.email
       FROM "Inscripcion" i
       JOIN "Usuario" u ON i.id_usuario = u.id_usuario
       WHERE i.id_curso = $1`,
      [id_curso]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar estudiantes por curso:', error);
    res.status(500).json({ mensaje: 'Error al listar estudiantes' });
  }
};

export const resultadosEjerciciosPorEstudianteCurso = async (req, res) => {
  try {
    const { id_usuario, id_curso } = req.params;
    const result = await pool.query(
      `SELECT r.*, 
              e.enunciado, 
              e.respuesta_correcta, 
              l.nombre_leccion, 
              m.nombre_modulo,
              TO_CHAR(r.fecha_realizacion, 'YYYY-MM-DD') as fecha_realizacion
       FROM "Resultado_Ejercicio" r
       JOIN "Ejercicio" e ON r.id_ejercicio = e.id_ejercicio
       JOIN "Leccion" l ON e.id_leccion = l.id_leccion
       JOIN "Modulo" m ON l.id_modulo = m.id_modulo
       WHERE r.id_usuario = $1 AND m.id_curso = $2
       ORDER BY r.id_resultado DESC`,
      [id_usuario, id_curso]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar resultados:', error);
    res.status(500).json({ mensaje: 'Error al listar resultados' });
  }
};

export const registrarNotaEvaluacion = async (req, res) => {
  try {
    const { id_evaluacion, id_usuario, nota_final } = req.body;

    // Validar si ya existe una nota para este estudiante y evaluación
    const existe = await pool.query(
      `SELECT 1 FROM "NotaEvaluacion" WHERE id_evaluacion = $1 AND id_usuario = $2`,
      [id_evaluacion, id_usuario]
    );
    if (existe.rows.length > 0) {
      return res.status(409).json({ mensaje: 'Ya se ha asignado una nota a este estudiante en esta evaluación.' });
    }

    const result = await pool.query(
      `INSERT INTO "NotaEvaluacion" (id_evaluacion, id_usuario, puntaje)
       VALUES ($1, $2, $3) RETURNING *`,
      [id_evaluacion, id_usuario, nota_final]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error al registrar nota:', error);
    res.status(500).json({ mensaje: 'Error al registrar nota' });
  }
};


export const listarUsuarios = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id_usuario, nombre, apellido, email, rol FROM "Usuario" ORDER BY id_usuario DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar usuarios:', error);
    res.status(500).json({ mensaje: 'Error al listar usuarios' });
  }
};

export const editarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, email, rol } = req.body;
    await pool.query(
      'UPDATE "Usuario" SET nombre = $1, apellido = $2, email = $3, rol = $4 WHERE id_usuario = $5',
      [nombre, apellido, email, rol, id]
    );
    res.json({ mensaje: 'Usuario actualizado correctamente' });
  } catch (error) {
    console.error('Error al editar usuario:', error);
    res.status(500).json({ mensaje: 'Error al editar usuario' });
  }
};

export const eliminarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM "Usuario" WHERE id_usuario = $1', [id]);
    res.json({ mensaje: 'Usuario eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar usuario:', error);
    res.status(500).json({ mensaje: 'Error al eliminar usuario' });
  }
};

export const listarInscripciones = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT i.id_inscripcion, i.id_usuario, i.id_curso, u.nombre, u.apellido, u.email, c.nombre_curso
       FROM "Inscripcion" i
       JOIN "Usuario" u ON i.id_usuario = u.id_usuario
       JOIN "Curso" c ON i.id_curso = c.id_curso
       ORDER BY i.id_inscripcion DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar inscripciones:', error);
    res.status(500).json({ mensaje: 'Error al listar inscripciones' });
  }
};

export const editarInscripcion = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_usuario, id_curso } = req.body;
    await pool.query(
      'UPDATE "Inscripcion" SET id_usuario = $1, id_curso = $2 WHERE id_inscripcion = $3',
      [id_usuario, id_curso, id]
    );
    res.json({ mensaje: 'Inscripción actualizada correctamente' });
  } catch (error) {
    console.error('Error al editar inscripción:', error);
    res.status(500).json({ mensaje: 'Error al editar inscripción' });
  }
};

export const eliminarInscripcion = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM "Inscripcion" WHERE id_inscripcion = $1', [id]);
    res.json({ mensaje: 'Inscripción eliminada correctamente' });
  } catch (error) {
    console.error('Error al eliminar inscripción:', error);
    res.status(500).json({ mensaje: 'Error al eliminar inscripción' });
  }
};


export const estadisticasDocente = async (req, res) => {
  try {
    // Total de estudiantes
    const totalEstudiantes = await pool.query(
      `SELECT COUNT(*) FROM "Usuario" WHERE rol = 'alumno'`
    );

    // Total de cursos
    const totalCursos = await pool.query(
      `SELECT COUNT(*) FROM "Curso"`
    );

    // Total de inscripciones
    const totalInscripciones = await pool.query(
      `SELECT COUNT(*) FROM "Inscripcion"`
    );

    // Estudiantes por curso
    const estudiantesPorCurso = await pool.query(
      `SELECT c.nombre_curso, COUNT(i.id_usuario) AS cantidad
       FROM "Curso" c
       LEFT JOIN "Inscripcion" i ON c.id_curso = i.id_curso
       GROUP BY c.id_curso, c.nombre_curso
       ORDER BY cantidad DESC`
    );

    // Progreso promedio por curso (porcentaje de ejercicios realizados)
    const progresoPorCurso = await pool.query(`
      SELECT c.nombre_curso,
        ROUND(
          COALESCE(
            100.0 * SUM(CASE WHEN re.id_resultado IS NOT NULL THEN 1 ELSE 0 END) / NULLIF(COUNT(e.id_ejercicio),0),
            0
          )
        ,2) AS porcentaje_realizado
      FROM "Curso" c
      JOIN "Modulo" m ON m.id_curso = c.id_curso
      JOIN "Leccion" l ON l.id_modulo = m.id_modulo
      JOIN "Ejercicio" e ON e.id_leccion = l.id_leccion
      LEFT JOIN "Resultado_Ejercicio" re ON re.id_ejercicio = e.id_ejercicio
      GROUP BY c.id_curso, c.nombre_curso
      ORDER BY porcentaje_realizado DESC
    `);

    res.json({
      totalEstudiantes: Number(totalEstudiantes.rows[0].count),
      totalCursos: Number(totalCursos.rows[0].count),
      totalInscripciones: Number(totalInscripciones.rows[0].count),
      estudiantesPorCurso: estudiantesPorCurso.rows,
      progresoPorCurso: progresoPorCurso.rows
    });
  } catch (error) {
    console.error('Error en estadísticas docente:', error);
    res.status(500).json({ mensaje: 'Error al obtener estadísticas' });
  }
};


export const editarLeccion = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_modulo, nombre_leccion, descripcion } = req.body;
    await pool.query(
      'UPDATE "Leccion" SET id_modulo = $1, nombre_leccion = $2, descripcion = $3 WHERE id_leccion = $4',
      [id_modulo, nombre_leccion, descripcion, id]
    );
    res.json({ mensaje: 'Lección actualizada correctamente' });
  } catch (error) {
    console.error('Error al editar lección:', error);
    res.status(500).json({ mensaje: 'Error al editar lección' });
  }
};

export const eliminarLeccion = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM "Leccion" WHERE id_leccion = $1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ mensaje: 'No se encontró la lección a eliminar' });
    }
    res.json({ mensaje: 'Lección eliminada correctamente' });
  } catch (error) {
    if (error.code === '23503') { // Violación de clave foránea
      res.status(400).json({ mensaje: 'No se puede eliminar la lección porque tiene ejercicios o recursos asociados.' });
    } else {
      console.error('Error al eliminar lección:', error);
      res.status(500).json({ mensaje: 'Error al eliminar lección' });
    }
  }
};

export const editarRecurso = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_leccion, tipo_recurso, url, descripcion } = req.body;
    await pool.query(
      'UPDATE "Recurso" SET id_leccion = $1, tipo_recurso = $2, url = $3, descripcion = $4 WHERE id_recurso = $5',
      [id_leccion, tipo_recurso, url, descripcion, id]
    );
    res.json({ mensaje: 'Recurso actualizado correctamente' });
  } catch (error) {
    console.error('Error al editar recurso:', error);
    res.status(500).json({ mensaje: 'Error al editar recurso' });
  }
};

export const eliminarRecurso = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM "Recurso" WHERE id_recurso = $1', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ mensaje: 'No se encontró el recurso a eliminar' });
    }
    res.json({ mensaje: 'Recurso eliminado correctamente' });
  } catch (error) {
    console.error('Error al eliminar recurso:', error);
    res.status(500).json({ mensaje: 'Error al eliminar recurso' });
  }
};


export const imprimirLeccionesEstudiante = async (req, res) => {
  try {
    const { id_usuario, id_curso } = req.params;

    // Obtener datos del estudiante
    const estudianteQuery = await pool.query(
      `SELECT nombre, apellido, email FROM "Usuario" WHERE id_usuario = $1`, [id_usuario]
    );
    if (estudianteQuery.rows.length === 0) {
      return res.status(404).json({ mensaje: 'Estudiante no encontrado' });
    }
    const estudiante = estudianteQuery.rows[0];

    // Obtener nombre del curso
    const cursoQuery = await pool.query(
      `SELECT nombre_curso FROM "Curso" WHERE id_curso = $1`, [id_curso]
    );
    if (cursoQuery.rows.length === 0) {
      return res.status(404).json({ mensaje: 'Curso no encontrado' });
    }
    const curso = cursoQuery.rows[0];

    // Obtener lecciones y resultados
    const leccionesQuery = await pool.query(
      `SELECT l.nombre_leccion, l.descripcion, m.nombre_modulo,
              e.enunciado, e.respuesta_correcta, re.respuesta_usuario, re.puntaje, 
              TO_CHAR(re.fecha_realizacion, 'YYYY-MM-DD') as fecha_realizacion
       FROM "Modulo" m
       JOIN "Leccion" l ON l.id_modulo = m.id_modulo
       LEFT JOIN "Ejercicio" e ON e.id_leccion = l.id_leccion
       LEFT JOIN "Resultado_Ejercicio" re ON re.id_ejercicio = e.id_ejercicio AND re.id_usuario = $1
       WHERE m.id_curso = $2
       ORDER BY l.nombre_leccion, e.id_ejercicio`, [id_usuario, id_curso]
    );

    // Calcular nota final: promedio de puntajes de ejercicios realizados
    const notaFinalQuery = await pool.query(
      `SELECT ROUND(AVG(re.puntaje)::numeric, 2) AS promedio, COUNT(*) AS cantidad
       FROM "Resultado_Ejercicio" re
       JOIN "Ejercicio" e ON re.id_ejercicio = e.id_ejercicio
       JOIN "Leccion" l ON e.id_leccion = l.id_leccion
       JOIN "Modulo" m ON l.id_modulo = m.id_modulo
       WHERE re.id_usuario = $1 AND m.id_curso = $2`,
      [id_usuario, id_curso]
    );

    const notaFinal = notaFinalQuery.rows[0]?.promedio ?? null;
    const cantidadEjercicios = Number(notaFinalQuery.rows[0]?.cantidad ?? 0);

    console.debug('Nota final:', { notaFinal, cantidadEjercicios });

    // Crear PDF
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    let buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename=lecciones_estudiante_${id_usuario}_curso_${id_curso}.pdf`,
        'Content-Length': pdfData.length
      });
      res.end(pdfData);
    });
    doc.on('error', (e) => console.error('PDF error:', e));

    // Logos
    const logoIzq = path.join(__dirname, '../assets/zonaedu.png');
    const logoDer = path.join(__dirname, '../assets/educativo.png');
    try { if (fs.existsSync(logoIzq)) doc.image(logoIzq, 50, 30, { width: 48 }); } catch {}
    try { if (fs.existsSync(logoDer)) doc.image(logoDer, doc.page.width - 98, 30, { width: 48 }); } catch {}

    // Encabezado
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0b5560')
      .text('República Bolivariana de Venezuela', { align: 'center' });
    doc.font('Helvetica').fontSize(10).fillColor('#333')
      .text('Ministerio del Poder Popular para la Educación', { align: 'center' });
    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#114c5f')
      .text('REPORTE DE LECCIONES Y EJERCICIOS', { align: 'center' });
    doc.moveDown(0.8);

    // Datos del estudiante y curso
    const cajaX = 45;
    const cajaW = doc.page.width - 90;
    const yDatos = doc.y;
    doc.rect(cajaX, yDatos, cajaW, 60).fillAndStroke('#f3fbfe', '#d0eef6');
    doc.fillColor('#114c5f').font('Helvetica-Bold').fontSize(11)
      .text('Estudiante:', cajaX + 7, yDatos + 8, { continued: true })
      .font('Helvetica').fillColor('#000')
      .text(` ${estudiante.nombre} ${estudiante.apellido} `, { continued: true })
      .font('Helvetica').fontSize(10).fillColor('#333')
      .text(`(${estudiante.email})`);
    doc.moveUp(0.4);
    doc.fillColor('#114c5f').font('Helvetica-Bold').fontSize(11)
      .text('Curso:', cajaX + 7, doc.y + 6, { continued: true })
      .font('Helvetica').fillColor('#000')
      .text(` ${curso.nombre_curso}`);
    doc.moveDown(1.6);

    // Helpers
    function checkSpace(extra = 60) {
      if (doc.y + extra > doc.page.height - 80) doc.addPage();
    }

    // Columnas
    const colX = [52, 240, 380, 452, 512];
    const colW = [180, 120, 60, 48, 70];

    // Iterar lecciones / ejercicios
    let lastLeccion = null;
    for (const row of leccionesQuery.rows) {
      if (row.nombre_leccion !== lastLeccion) {
        checkSpace(90);
        doc.moveDown(0.4);
        const yLeccion = doc.y;
        doc.rect(45, yLeccion, cajaW, 36).fillAndStroke('#eef8fb', '#cfeef6');
        doc.fillColor('#114c5f').font('Helvetica-Bold').fontSize(11)
          .text(`Lección: ${row.nombre_leccion}`, 52, yLeccion + 8, { continued: true });
        doc.font('Helvetica').fontSize(10).fillColor('#333')
          .text(`   Módulo: ${row.nombre_modulo}`, { align: 'right' });
        doc.moveDown(1);
        if (row.descripcion) {
          doc.font('Helvetica').fontSize(10).fillColor('#222')
            .text(row.descripcion, 52, doc.y, { width: cajaW - 14, align: 'justify' });
          doc.moveDown(0.6);
        }
        const yEnc = doc.y;
        doc.rect(45, yEnc, cajaW, 18).fillAndStroke('#dff3fb', '#bfeaf6');
        doc.fillColor('#114c5f').font('Helvetica-Bold').fontSize(10)
          .text('Ejercicio', colX[0], yEnc + 4, { width: colW[0], align: 'left' })
          .text('Resp. Est.', colX[1], yEnc + 4, { width: colW[1], align: 'center' })
          .text('Resp. Corr.', colX[2], yEnc + 4, { width: colW[2], align: 'center' })
          .text('Puntaje', colX[3], yEnc + 4, { width: colW[3], align: 'center' })
          .text('Fecha', colX[4], yEnc + 4, { width: colW[4], align: 'center' });
        doc.moveDown(1.2);
        lastLeccion = row.nombre_leccion;
      }

      if (row.enunciado) {
        checkSpace(30);
        const yFila = doc.y;
        doc.rect(45, yFila, cajaW, 20).fillAndStroke('#ffffff', '#efefef');
        doc.fillColor('#000').font('Helvetica').fontSize(10)
          .text(row.enunciado.length > 80 ? row.enunciado.substring(0, 77) + '...' : row.enunciado, colX[0], yFila + 4, { width: colW[0], align: 'left' })
          .text((row.respuesta_usuario ?? 'No resp.').toString().substring(0, 20), colX[1], yFila + 4, { width: colW[1], align: 'center' })
          .text((row.respuesta_correcta ?? '-').toString().substring(0, 12), colX[2], yFila + 4, { width: colW[2], align: 'center' })
          .text(row.puntaje !== null && row.puntaje !== undefined ? String(row.puntaje) : '-', colX[3], yFila + 4, { width: colW[3], align: 'center' })
          .text(row.fecha_realizacion ?? '-', colX[4], yFila + 4, { width: colW[4], align: 'center' });
        doc.moveDown(1.0);
      }
    }

    // Nota final del curso
    checkSpace(80);
    doc.moveDown(0.8);
    const yNota = doc.y;
    doc.rect(45, yNota, cajaW, 56).fillAndStroke('#eef6f5', '#cfe9e6');
    doc.fillColor('#114c5f').font('Helvetica-Bold').fontSize(11)
      .text('Nota Final del Curso', 52, yNota + 8);
    doc.font('Helvetica').fontSize(10).fillColor('#000');

    if (cantidadEjercicios > 0 && notaFinal !== null) {
      doc.text(`Promedio: ${notaFinal} / 100`, 52, yNota + 26);
      doc.text(`Ejercicios realizados: ${cantidadEjercicios}`, 300, yNota + 26);
    } else {
      doc.text('No hay ejercicios realizados en este curso.', 52, yNota + 26);
    }

    // Pie
    doc.fontSize(9).fillColor('#888').text('Reporte generado automáticamente', 0, doc.page.height - 35, { align: 'center' });

    doc.end();
  } catch (error) {
    console.error('Error al generar PDF:', error);
    res.status(500).json({ mensaje: 'Error al generar PDF', detalle: error.message });
  }
};
// ...existing code...


export const listarPuntajesEstudiante = async (req, res) => {
  try {
    const { id_usuario, id_curso } = req.params;
    const result = await pool.query(
      `SELECT re.id_resultado, e.enunciado, l.nombre_leccion, m.nombre_modulo, re.puntaje
       FROM "Resultado_Ejercicio" re
       JOIN "Ejercicio" e ON re.id_ejercicio = e.id_ejercicio
       JOIN "Leccion" l ON e.id_leccion = l.id_leccion
       JOIN "Modulo" m ON l.id_modulo = m.id_modulo
       WHERE re.id_usuario = $1 AND m.id_curso = $2
       ORDER BY re.id_resultado DESC`,
      [id_usuario, id_curso]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error al listar puntajes:', error);
    res.status(500).json({ mensaje: 'Error al listar puntajes' });
  }
};

export const editarPuntajeEjercicio = async (req, res) => {
  try {
    const { id_resultado } = req.params;
    const { puntaje } = req.body;
    await pool.query(
      'UPDATE "Resultado_Ejercicio" SET puntaje = $1 WHERE id_resultado = $2',
      [puntaje, id_resultado]
    );
    res.json({ mensaje: 'Puntaje actualizado correctamente' });
  } catch (error) {
    console.error('Error al editar puntaje:', error);
    res.status(500).json({ mensaje: 'Error al editar puntaje' });
  }
};













// Solicitar recuperación (envía correo con enlace)
export const solicitarRecuperacion = async (req, res) => {
    const { email } = req.body;
    try {
        const result = await pool.query('SELECT * FROM "Usuario" WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(404).json({ mensaje: "Correo no registrado" });
        }
        const usuario = result.rows[0];

        const token = crypto.randomBytes(32).toString('hex');
        const expiracion = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

        await pool.query(
            'UPDATE "Usuario" SET reset_token = $1, reset_token_expiracion = $2 WHERE email = $3',
            [token, expiracion, email]
        );

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
              // correo de donse se enviaran los datos
                user: 'liceolibertador2025@gmail.com',
                pass: 'slsd krqq nizd pxwn'
            }
        });

        const enlace = `http://localhost:3000/restablecer/${token}`;

        await transporter.sendMail({
           
            from: '"Soporte Liceo" <TU_CORREO@gmail.com>',
            to: email,
            subject: "Recuperación de acceso",
            html: `<p>Hola ${usuario.nombres},</p>
                   <p>Haz clic en el siguiente enlace para restablecer tu contraseña y ver tu usuario:</p>
                   <a href="${enlace}">${enlace}</a>
                   <p>Tu usuario es: <b>${usuario.usuario}</b></p>
                   <p>Este enlace expirará en 1 hora.</p>`
        });

        res.json({ mensaje: "Correo de recuperación enviado" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ mensaje: "Error enviando correo de recuperación" });
    }
};


export const restablecerContrasena = async (req, res) => {
    const { token } = req.params;
    const { nuevaContrasena } = req.body;
    try {
        const result = await pool.query(
            'SELECT * FROM "Usuario" WHERE reset_token = $1 AND reset_token_expiracion > NOW()',
            [token]
        );
       /* if (result.rows.length === 0) {
            return res.status(400).json({ mensaje: "Token inválido o expirado" });
        }*/
        const hash = await bcrypt.hash(nuevaContrasena,  10);

        await pool.query(
            'UPDATE "Usuario" SET contraseña = $1, reset_token = NULL, reset_token_expiracion = NULL WHERE reset_token = $2',
            [hash, token]
        );
        res.json({ mensaje: "Contraseña restablecida correctamente" });
    } catch (error) {
        res.status(500).json({ mensaje: "Error al restablecer la contraseña" });
    }
};

